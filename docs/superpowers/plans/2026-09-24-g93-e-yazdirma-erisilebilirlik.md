# G93-E — Yazdırma katmanı (`YazdirmaAnteti`, düz Ctrl+P, yazı ailesi kuralı) ve erişilebilirlik (`scope`, atlama bağlantısı, eksen yazısı, `sr-only h1`) — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, tek koşu. Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run`; yazdırma emülasyonu Fable kapısında (Playwright `emulateMedia`). Commit Fable'ındır.

**Hedef:** Düz Ctrl+P hiçbir sayfada boş/başlıksız çıktı vermesin; 8 yazdırma alanı tek antet bileşenini kullansın; belge türüne göre yazı ailesi kuralı (serif = resmî yazı/sözleşme/eksik evrak yazısı/hatırlatma, sans = liste/rapor); tablo başlıkları `scope`, kabukta "İçeriğe atla", grafik eksen yazısı ≥ 12 px, `/on-kayit` `sr-only h1`.

**Spec:** `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` §1.6 P1–P5, §1.7 A1–A5, §1.9 (`/on-kayit` h1), §3 Dalga E.

**Mimari:** `print.css`'e `body:has([data-print-area]) [data-print-baslik] { display:none !important }` — `PageHeader` artık `print:hidden` DEĞİL, `data-print-baslik` taşır (design-guard'daki "PageHeader print:hidden" bekçisi yeni sözleşmeye güncellenir). Filtre/araç şeritleri `data-print-hidden`. `components/ui/yazdirma-anteti.tsx`: `YazdirmaAnteti({ okulAdi, logoUrl?, kampusEtiketi?, belgeAdi, tarih?, filtreOzeti?, altBilgi? })` — logo · okul adı · kampüs · belge adı · tarih satırı; `YazdirmaAltBilgi({ yazdiran?, sayfaNotu? })`. Yazdırma yazı ailesi: `data-print-yazi="serif" | "sans"` özniteliği + `print.css` kuralı (`[data-print-yazi="serif"] { font-family: var(--font-serif-print) }` — token EKLENMEZ: `font-serif` Tailwind yerleşik `ui-serif, Georgia…` yığını; `belge-govde`/`form-sayfasi` zaten `font-serif` kullanıyor → aynı utility, `print.css`'te ek yığın yok).

**Tech:** React 19, Tailwind v4 (`print:` varyantı, `font-serif`), Vitest, Playwright (Fable).

## Küresel Kısıtlar

- design-guard kuralları; metin yalnız `messages.ts`; yeni bağımlılık YOK; `app.css` DEĞİŞMEZ (yalnız `print.css`).
- KVKK yazdırma sözleşmesi korunur: yazdırma alanları yalnız eylemle mount olur (`tests/print-alanlari.test.tsx` bekçileri AYNEN yeşil); veli telefonu maskeli.
- `data-print-area` + `hidden print:block` kalıbı korunur; yalnız ANTET bileşeni ve yazı ailesi özniteliği değişir.
- Resmî yazı (`belge-govde.tsx`) ve kayıt formları (`form-sayfasi.tsx`) kendi antetini korur (mevzuata bağlı biçim); yalnız tarih/kampüs paritesi ve `data-print-yazi="serif"` eklenir.
- Commit'leri Fable atar.

## İnceleme Odağı

1. **Yazdırma alanı VARKEN sayfa başlığı gizli, YOKKEN görünür** (`:has` kuralı) → `print.css` birim testi yok (CSS); Fable emülasyonu: `/health` (alan yokken başlık var; "Listeyi Yazdır" sonrası alan var, başlık yok).
2. **Filtre etiketleri düğmesiz sarkmaz:** filtre şeridi `data-print-hidden` → `/children` emülasyonunda "Sınıf/Durum" etiketleri yok.
3. **Antet kampüs paritesi:** tek kampüslü okulda kampüs satırı YOK (G20 Faz 5C kalıbı) → `yazdirma-anteti.test.tsx`.
4. **Serif/sans ayrımı ekranı etkilemez:** `data-print-yazi` yalnız `@media print` içinde; ekran görünümü aynı → test: bileşen kökünde `font-serif` sınıfı YOK (ekranda), öznitelik var.
5. **Atlama bağlantısı ilk Tab'da görünür, `main`'e odaklar:** `AppShell`/`AdminShell` `main` `id="icerik" tabIndex={-1}`; test: link `href="#icerik"`, `sr-only focus:not-sr-only`.

---

## Bölümleme (Opus için öneri)

| Sahip | Başlık | Dosyalar |
|---|---|---|
| **Sonnet-A** | Yazdırma katmanı | `apps/web/src/styles/print.css`, `apps/web/src/components/ui/page-header.tsx`, `apps/web/src/components/ui/yazdirma-anteti.tsx` (yeni), `apps/web/src/components/ui/messages.ts` (antet sabit metinleri: "Tarih", "Filtre", "Yazdıran"), `apps/web/tests/ui/yazdirma-anteti.test.tsx` (yeni), `apps/web/tests/design-guard.test.ts` (PageHeader bekçisi), `apps/web/tests/print-alanlari.test.tsx` (antet iddiaları), 8 yazdırma alanı: `src/routes/children/index.tsx` (acil liste + filtre şeridi `data-print-hidden`), `src/features/health/components/{saglik-istatistik,saglik-tablosu}.tsx`, `src/features/documents/components/{evrak-ozet,tebligat-modal}.tsx`, `src/features/reminders/components/hatirlatma-taslak.tsx`, `src/features/lottery/components/aday-karti.tsx`, `src/features/mfa/components/kurtarma-kodlari.tsx`, `src/features/official-letter/components/belge-govde.tsx` (yalnız `data-print-yazi` + tarih paritesi), `src/features/registration-forms/components/form-sayfasi.tsx` (aynı), `src/features/announcements/components/yazdir-onizleme.tsx` (antet), teknik-mimari §9.2 "küçük zorunlular" |
| **Sonnet-B** | Erişilebilirlik | `apps/web/src/components/layout/{app-shell,admin-shell}.tsx` (atlama bağlantısı + `main id/tabIndex`), `apps/web/src/components/layout/messages.ts` (`atla: 'İçeriğe atla'`), `apps/web/tests/ui/layout.test.tsx` + `tests/components/admin-shell.test.tsx` (atlama testleri), **`scope="col"` süpürmesi** (25 dosya — §1.7 A1 listesi: `routes/children/index.tsx` HARİÇ (A'da), `routes/settings/okul/hesaplar.tsx`, `routes/lottery/applications.tsx`, `routes/fees/index.tsx`, `routes/fees/plans.tsx`, `routes/settings/okul/kampusler.tsx`, `routes/finance/analytics.tsx`, `features/health/components/saglik-tablosu.tsx` HARİÇ (A'da), `features/drivers/components/sofor-listesi.tsx`, `features/lottery/components/on-kayit-kuyrugu.tsx`, `features/dashboard/components/kampus-kirilimi.tsx`, `features/academic-year/components/plan-adimi.tsx`, `features/summaries/components/ogretmen-ozet-tablosu.tsx`, `features/reminders/components/gecmis-tablosu.tsx`, `features/fees/components/{generate-invoices-dialog,dekont-kuyrugu}.tsx`, `features/analytics/components/{yoklama-blogu,ogrenci-blogu}.tsx`, `features/documents/components/evrak-matrisi.tsx`, `features/children/components/muhasebe-liste.tsx`, `features/announcements/components/analitik-sekmesi.tsx`, `features/registration-forms/components/veli-sozlesmesi.tsx`), `features/analytics/components/grafikler.tsx` + `features/finance/components/finans-grafikler.tsx` (eksen `fontSize` 12), `src/routes/on-kayit/index.tsx` + `tests/h1-parite-guard.test.ts` (istisna kaldırılır) + `features/prereg/messages.ts` (h1 metni varsa) |

**Not (C dalgasıyla ilişki):** Dalga C bu dosyaların çoğunda `<table>`'ı `VeriTablosu`'na taşımış olacak (`th scope="col"` zaten `VeriTablosu`'nda) — E koşusu C'den SONRA çalışır; Sonnet-B yalnız **kalan** ham `<th>`'lere `scope` ekler (liste E başında yeniden grep'lenir; Opus bölmede güncel listeyi yazar).

## Görev A1: `print.css` + `PageHeader` sözleşmesi (Sonnet-A)

- [ ] `page-header.tsx:26` `print:hidden` → kaldır; kök `div`'e `data-print-baslik` ekle. Yorum: "G93-E: yazdırma alanı varken print.css `:has` kuralı gizler; düz Ctrl+P'de başlık basılır."
- [ ] `print.css`: `body:has([data-print-area]) [data-print-baslik], body:has([data-print-area]) [data-print-govde] { display: none !important; }` · `[data-print-yazi="serif"] { font-family: ui-serif, Georgia, 'Times New Roman', serif; }` · `[data-print-area] table { font-size: 10.5pt; }` · `[data-print-area] { font-size: 11pt; line-height: 1.4; }` · `@page { size: A4; margin: 15mm; }` (var) · `a[href]::after { content: none; }` (tarayıcı URL eklerini bastır).
- [ ] `tests/design-guard.test.ts` "PageHeader kök sınıfı print:hidden içerir" → "PageHeader kökü `data-print-baslik` taşır ve `print:hidden` İÇERMEZ".
- [ ] `/health` ekran içeriği: `saglik-istatistik.tsx:178` `print:hidden` → `data-print-govde` (koşulsuz sınıf yerine öznitelik; alan mount olunca `:has` kuralı gizler; alan yokken ekran içeriği basılır). Aynı kalıp `saglik-tablosu.tsx` Card (`print:hidden` → `data-print-govde`), `hatirlatma-taslak.tsx:97,116`, `evrak-ozet.tsx:220,258`.
- [ ] Filtre/araç şeritleri `data-print-hidden`: `children/index.tsx` filtre bloğu + başlık eylemleri (PageHeader `actions` sarmalayıcısı `page-header.tsx`'te `data-print-hidden`), `saglik-tablosu.tsx` filtre bloğu, `evrak-ozet.tsx` "Hızlı raporlama araçları" kartı, `yazdir-onizleme.tsx` format düğmeleri.
- [ ] Kanıt: `grep -rn "print:hidden" apps/web/src --include=*.tsx` → yalnız `dialog.tsx`, `sheet.tsx` (overlay/panel) ve `aday-karti`/`kayit-formu-modal`/`tebligat-modal`/`resmi-yazi-modal` DialogContent geçişleri (Opus listeyi doğrular); PageHeader'da yok.

## Görev A2: `YazdirmaAnteti` (Sonnet-A)

- [ ] **Test (kırmızı)** `tests/ui/yazdirma-anteti.test.tsx`: okul adı + belge adı render; `kampusEtiketi` yokken kampüs satırı YOK; `tarih` verilmezse `Intl.DateTimeFormat('tr-TR')` bugünü basar (mock `Date`); `filtreOzeti` verilince "Filtre:" satırı, verilmezse `UI_METIN.yazdirma.filtreYok` ("Filtre uygulanmadı"); `logoUrl` yoksa `Logo` bileşeni.
- [ ] **Uygula:** `components/ui/yazdirma-anteti.tsx` — `<header className="mb-4 flex flex-col items-center gap-1 border-b-2 border-natural-border pb-3 text-center">` logo (`size-12`) · `<p className="text-subtitle font-semibold">{okulAdi}</p>` · kampüs (koşullu, `text-caption text-natural-text-muted`) · `<p className="text-body font-semibold">{belgeAdi}</p>` (büyük harf YOK — §9.4 md.14 istisnası yalnız resmî belge başlıkları) · `<p className="text-caption text-natural-text-muted">{UI_METIN.yazdirma.tarih}: {tarih}</p>` · filtre satırı. `YazdirmaAltBilgi`: `<footer className="mt-6 border-t border-dashed border-natural-border-subtle pt-2 text-caption text-natural-text-muted">` "Yazdıran: {ad} · {tarih}" (opsiyonel) + `sayfaNotu`. `ui/messages.ts` `yazdirma: { tarih: 'Tarih', filtre: 'Filtre', filtreYok: 'Filtre uygulanmadı', yazdiran: 'Yazdıran' }`.
- [ ] 8 alanda kullan: `AcilDurumListesiYazdirmaAlani` (children), `YemekhaneRaporu` (saglik-istatistik), `SaglikKartiYazdir` (saglik-tablosu), `TopluRapor` (evrak-ozet), `TebligatYazisiPrint` (tebligat-modal; `data-print-yazi="serif"`, gövde `font-mono` → kaldır), `HatirlatmaYazdirmaAlani` (hatirlatma-taslak; serif, mono kaldır), `aday-karti.tsx` (ızgara üstü antet; kart içeriği aynen), `kurtarma-kodlari.tsx` (antet belge adı `MFA_METIN.kurtarmaKodlari.belgeAdi`), `yazdir-onizleme.tsx` (mevcut antet → `YazdirmaAnteti`; pano formatı korunur). Her alanın eski elle antet bloğu silinir; filtre özeti olanlar (`saglik-istatistik`, `evrak-ozet`) `filtreOzeti` prop'una taşınır.
- [ ] `tests/print-alanlari.test.tsx`: mevcut iddialar aynen; her alan için "antet okul adı + belge adı içerir" iddiası (dosyadaki fikstürlerle).
- [ ] `belge-govde.tsx` ve `form-sayfasi.tsx`: kök `data-print-yazi="serif"`; tarih satırı zaten var (`tarih`/`uretimTarihi`); değişiklik yalnız öznitelik.
- [ ] `npx vitest run tests/ui/yazdirma-anteti.test.tsx tests/print-alanlari.test.tsx tests/design-guard.test.ts tests/features/health tests/features/documents tests/features/reminders tests/features/lottery tests/features/mfa tests/routes/children.test.tsx tests/routes/announcements-index.test.tsx` yeşil; `tsc` 0.
- [ ] teknik-mimari §9.2 "küçük zorunlular" paragrafına: "REVİZYON 2026-09-24 (G93-E): `PageHeader` `data-print-baslik`; `print.css` `:has([data-print-area])` kuralı; ortak `YazdirmaAnteti`; yazı ailesi kuralı serif/sans (`data-print-yazi`)."

## Görev B1: Atlama bağlantısı (Sonnet-B)

- [ ] **Test (kırmızı)** `layout.test.tsx`: `getByRole('link', { name: LAYOUT_METIN.menu.atla })` `href="#icerik"`, sınıfı `sr-only` + `focus:not-sr-only`; `main` `id="icerik"` ve `tabIndex={-1}`. Aynı test `admin-shell.test.tsx`.
- [ ] **Uygula:** `app-shell.tsx` kök `div` ilk çocuğu `<a href="#icerik" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-natural-surface-raised focus:px-4 focus:py-2 focus:text-body focus:text-natural-text focus:outline-2 focus:outline-natural-accent">{LAYOUT_METIN.menu.atla}</a>`; `<main id="icerik" tabIndex={-1} className="flex-1 outline-none">`. `admin-shell.tsx` aynı. `messages.ts` `menu.atla: 'İçeriğe atla'`.
- [ ] `npx vitest run tests/ui/layout.test.tsx tests/components/admin-shell.test.tsx` yeşil.

## Görev B1b: B-2 denetim devirleri (Sonnet-B — `routes/announcements/index.tsx`, `tests/routes/announcements-index.test.tsx`, `tests/ui/button.test.tsx`)

- [ ] `announcements/index.tsx` createMutation `onSuccess`: `navigate('/announcements')` → `navigate('/announcements', { replace: true })` (kullanıcı `?sekme=olustur`'dayken geri tuşu Oluştur sekmesine dönmesin); test: oluşturma sonrası `router.state.location.search === ''` ve geçmiş uzunluğu artmaz.
- [ ] `announcements-index.test.tsx:393` test adı/yorumu güncel davranışa ("Oluştur sekmesini `?sekme=olustur` ile açar") göre yeniden adlandırılır (iddialar aynı).
- [ ] `button.test.tsx:116` regex `/\bborder-semantic-danger(?!\/)\b/` → `/(^|\s)border-semantic-danger(\s|$)/` (tire ile devam eden sınıfı eşlemesin).

## Görev B1c: C-2 denetim devirleri (düşük bulgular — sahibi Opus dosyaya göre atar)

- [ ] `features/health/components/saglik-tablosu.tsx` (Sonnet-A dosyası): 'Kart' sütunu `hizala: 'sag'` kaldırılır (sola) ya da satır hücresi `justify-end` — başlık/hücre hizası aynı olsun.
- [ ] `routes/settings/kayit/kvkk.tsx`: saklama kartında `SaklamaRozeti` 'Kapalı' iken Süre alanı `kapaliRozet` metnini tekrarlamasın (alan değeri '—' ya da alan gizlenir); `tests/routes/settings-kvkk-kart.test.tsx` tekil eşleşme.
- [ ] `features/lottery/components/on-kayit-kuyrugu.tsx`: `VeriTablosu` children gövdesi girintisi (prettier/eslint biçimi).
- [ ] `tests/features/subscription/plan-comparison-kart.test.tsx` + `tests/routes/finance-analytics-kart.test.tsx`: boş liste senaryosu (boş mesaj/EmptyState) eklenir.

## Görev B1d: Dalga D devirleri (route `description` bağlama + 2 sözlük düzeltmesi)

- [ ] **11 rota `PageContainer description` almıyor** (D-1/D-2 sözlükleri `aciklama` anahtarını yazdı, route bağlamadı — `ui:tara` 1280 `pageDesc` boş): `routes/dashboard.tsx` (`DASHBOARD_METIN.aciklama`), `routes/children/index.tsx` (`CHILDREN_METIN.liste.aciklama`), `routes/classes/index.tsx` (`CLASSES_METIN.liste.aciklama`), `routes/attendance/index.tsx` (`ATTENDANCE_METIN.aciklama`), `routes/attendance/history.tsx` (`ATTENDANCE_METIN.gecmisSayfa.aciklama`), `routes/reports/new.tsx` (`REPORTS_METIN.aciklama`), `routes/announcements/index.tsx` (`ANNOUNCEMENTS_METIN.liste.aciklama`), `routes/fees/index.tsx` (`FEES_METIN.faturalar.aciklama`), `routes/fees/plans.tsx` (`FEES_METIN.planlar.aciklama`), `routes/fees/receipts.tsx` (`FEES_METIN.kuyruk.aciklama`), `routes/guardians.tsx` (`GUARDIANS_METIN.aciklama`) — her rotanın VERİ YÜKLÜ ana `PageContainer`'ına tek satır `description={…}` (yükleniyor/hata/yetkisiz dallarına değil); anahtar adları sözlükten doğrulanır. D-2'nin lottery ×4 / branches / assistant / reports-analytics / ozet ×2 rotaları da `pageDesc` ile kontrol edilir; boşsa aynı şekilde bağlanır. Test: ilgili route testine `getByText(aciklama)` (kapsayıcı `main`/`PageContainer` içinde) iddiası ya da `ui:tara` Fable kapısı.
- [ ] `features/attendance-alerts/messages.ts:60` dilbilgisi: 'Kaç gün devamsızlıkta hangi bildirimin gönderileceğini ve velilere gidecek metinleri buradan yönetilir.' → 'Kaç gün devamsızlıkta hangi bildirimin gönderileceği ve velilere gidecek metinler buradan yönetilir.' (`settings/ayar-dizini.ts` kopyası varsa eşitlenir).
- [ ] `features/dashboard/messages.ts:197-202` görev listesi maddeleri tek tonda (hitapsız durum bildirimi, 202 ile tutarlı): ör. 'mazeret onay bekliyor', 'izin talebi bekliyor', 'uyarı onay bekliyor', 'fatura gecikmiş', 'rıza güncellenmeli' — fonksiyon imzaları aynı; `tests/features/gorevler-checklist.test.tsx` eşleşmeleri güncellenir.

## Görev B2: `scope="col"` süpürmesi + eksen yazısı + `/on-kayit` h1 (Sonnet-B)

- [ ] Kalan ham `<th>`'lere `scope="col"` (satır başlığı olanlara `scope="row"` — yalnız `plan-comparison`/`veli-sozlesmesi` gibi ilk sütun başlık ise). Kanıt: `grep -rho "<th [^>]*>\|<th>" apps/web/src --include=*.tsx | grep -vc "scope="` → 0.
- [ ] `grafikler.tsx` ve `finans-grafikler.tsx`: tüm `tick={{ fontSize: 10|11 … }}` → `12`; `YAxis width` gerekiyorsa +8.
- [ ] `routes/on-kayit/index.tsx`: kart başlığı zaten görünür "Ön Kayıt Başvurusu" (`prereg.giris.baslik`) — bu `<h1>` yapılır (görünür ana başlık kuralı 1. dalı); `tests/h1-parite-guard.test.ts` istisna listesinden `/src/routes/on-kayit/index.tsx` çıkarılır (ham `<h1>` kuralı: istisna kalkınca dosya `PageContainer` kullanmadığından ham `<h1>` kalır → bekçi "ham h1" ihlali verir; bu yüzden istisna satırı **kalır**, gerekçe yorumu "kendi h1'i var" olarak güncellenir); `tests/routes/on-kayit*.test.tsx`'e `getByRole('heading', { level: 1 })` iddiası.
- [ ] `npx vitest run tests/features/analytics tests/routes/finance-analytics.test.tsx tests/routes/on-kayit*.test.tsx tests/h1-parite-guard.test.ts` (var olanlar) yeşil; `tsc` 0.

## Kabul Ölçütleri

1. `page-header.tsx`'te `print:hidden` yok, `data-print-baslik` var; design-guard bekçisi güncel ve yeşil.
2. `print.css` `:has([data-print-area])` kuralı + serif/sans + tablo punto kuralları var (grep).
3. 8 yazdırma alanı `YazdirmaAnteti` kullanır (`grep -rl "YazdirmaAnteti" apps/web/src` ≥ 9 dosya, bileşen dahil); elle antet blokları kalktı (`grep -rn "font-semibold uppercase" <8 dosya>` → 0).
4. `tebligat-modal.tsx` ve `hatirlatma-taslak.tsx` yazdırma gövdesinde `font-mono` yok; `data-print-yazi="serif"` var (bu ikisi + belge-govde + form-sayfasi).
5. `print-alanlari.test.tsx` (KVKK bekçileri) + yeni antet iddiaları yeşil.
6. `scope`süz `<th>` 0; eksen `fontSize` < 12 → 0 (`grep -rn "fontSize: 1[01]" apps/web/src` → 0).
7. Atlama bağlantısı iki kabukta; testleri yeşil.
8. `/on-kayit` `h1` testi yeşil.
9. `tsc` 0; tam `vitest` yeşil; `app.css` diff yok.
10. **Fable kapısı:** build/lint/vitest; yazdırma emülasyonu (`emulateMedia print`, 794×1123): `/health` (alan yokken başlık + içerik var, boş sayfa yok), `/children`, `/fees`, `/documents`, `/reports/:id/:date` başlık + içerik, filtre etiketi sarkmıyor; "Listeyi Yazdır" sonrası `/health` çıktısında ekran içeriği yok + antet var; `ui:tara` 12 px altı yazı 0.
