# G98 — Sekme ve düğme taraması: beş bulgunun düzeltilmesi Implementation Plan

> **For agentic workers:** Yürütme `fable-opus-sonnet` iş akışıyladır (CLAUDE.md Orkestrasyon). Koşu bu planın §3'ünü ve §1 Global Constraints'i okur.

**Goal:** Uygulamadaki tüm sekme ve düğmelerin çalışır olduğunu ölçen taramanın bulduğu beş kusuru kapatmak: muhasebede çalışmayan "Resmî yazı hazırla" düğmesi, kurucu/yöneticide etkisiz "raporunu görüntüle" düğmesi, öğretmene görünen ama yetkisiz "Analitik" sekmesi, panelsiz üç filtre çubuğu, veli portalı boş/hata durumunda eksik sayfa başlığı.

**Architecture:** Tek koşu, iki Sonnet, yalnız `apps/web` içinde ekran ve test dosyaları. Sunucu, migration, Edge Function, izin kataloğu ve npm bağımlılıkları değişmez. Her düzeltme mevcut bir kalıbı uygular (izin kapısı `usePermission().can`, `LISTE_ID` tabpanel bağı, `PageContainer title`).

**Tech Stack:** React 19 + Vite + Tailwind v4, TanStack Query, Radix Tabs, vitest + Testing Library, Playwright.

**Spec:** Yok (brainstorming bounded). Kaynak: Fable taraması 2026-09-30 — oturum-yerel betik `apps/web/node_modules/.tarama/buton-sekme-tarama.mjs`, çıktılar `apps/web/test-results/buton-tarama*/` (6 rol × 113 rota, 122 sekme, 2 963 kontrol, 519 tıklama; ayrıntı §2 ve rapor `docs/audit/98-buton-sekme-taramasi.md`, kapanışta yazılır).

## 0. Onay kaydı

- Kullanıcı talebi (2026-09-30): "Tüm sekmelerin ve butonların aktif ve çalışır durumda olup olmadığı kontrol edilsin; sorunlu kısımların tamamı düzeltilsin."
- Kapsam sorusuna yanıt birebir "1-5 hepsi (Önerilen)".
- Bilinçli "Yakında" yer tutucuları sorusuna yanıt birebir "Olduğu gibi kalsın (Önerilen)" — Duyurular › Toplu İletişim sekmesi, devamsızlık uyarı ayarlarındaki E-posta / Uygulama içi kanal seçenekleri, Manuel Hatırlatma SMS/WhatsApp düğmeleri ve evrak tebligat SMS bölümü DEĞİŞMEZ (§19 sahte gönderim yasağı korunur).
- Plan onayı sorusuna yanıt birebir "Onayla, başlat (Önerilen)" (2026-09-30).

## 1. Global Constraints

- Arayüz metni koda gömülmez; her yeni metin ilgili `messages.ts` anahtarından gelir. Token'lar `app.css`'ten; ham hex, rastgele ölçü (`w-[347px]`), `dark:` öneki YASAK. Ekranda ham `<button>`/`<input>` yok — yalnız `components/ui/`.
- Yeni npm paketi YOK. `.env`, anahtarlar, `supabase/**`, `packages/shared/**` DEĞİŞMEZ. Prod'a hiçbir şey uygulanmaz.
- Sonnet'ler `npm run build`, `db reset`, `test db`, e2e koşmaz; yalnız `npx vitest run <dosya>`, `npx tsc --noEmit`, `npx eslint <dosya>`. Commit atmaz; ayrı rapor dosyası yazmaz.
- Mevcut testler gevşetilmez ve silinmez; yalnız bu planda adı geçen iddialar, yazılı gerekçeyle güncellenir. Her yeni test kırmızı-önce koşulur (üretim değişikliği geçici olarak geri alınarak ya da değişiklikten önce koşularak); komut ve çıktı özeti raporda.
- Test locator'ları rol ve erişilebilir ad üzerinden; çıplak `getByText` yalnız metin varlığı ölçülürken.
- Kanıtta `grep` kullanılıyorsa yorum satırları da sayılır.
- İki Sonnet aynı dosyaya yazmaz (bölme aşağıdaki Kapsam tablosuna göre).

## 2. Bulgu → görev eşlemesi

| No | Bulgu (tarama, 2026-09-30) | Kanıt | Görev |
|---|---|---|---|
| 1 | Muhasebe rolünde Aidatlar › satır › "… için resmî yazı hazırla": pencere açılır, "yüklenemedi" — `children` `select … single()` 406 `PGRST116` (muhasebe `children` tablosunu RLS ile okuyamaz; EF `ai-assistant` `official-letter` Kapı 1a `ROL_KUMELERI.personel` = owner/admin/teacher) | `buton-tarama-p3/muhasebe.json` `/fees` tıklamaları | A1 |
| 2 | Öğretmen Portalı › Gelişim Raporu: kurucu/yönetici (`yazabilir=false`) hesabında "… raporunu görüntüle" ETKİSİZ — `gelisim-sekmesi.tsx` `!yazabilir` dalı `viewingReport` dalından ÖNCE render edilir; salt-okunur not metni "buradan yalnızca raporları görüntüleyebilirsiniz" derken görüntüleme çalışmaz | `buton-tarama-y2/yonetici.json` `/portal/teacher` tıklamaları; öğretmende aynı düğme `dom` etkisi | A3 |
| 3 | Duyurular › "Analitik" sekmesi öğretmene görünür, tıklanınca "Bu bölümü görüntüleme yetkiniz yok" (`analytics.view` yalnız owner/admin) | `buton-tarama/ogretmen.json` `/announcements` sekmeleri | A2 |
| 4 | Radix Tabs filtre olarak kullanılan üç yerde `TabsTrigger` `aria-controls` var olmayan id'ye işaret eder (panel yok): `/calendar` tür filtresi, `/leave` durum filtresi, Duyurular › Oluştur › şablon kütüphanesi kategori filtresi. Platform sayfaları (`admin/requests`, `admin/support`, `admin/announcements`, `settings/abonelik/destek`) aynı sorunu `LISTE_ID` + `role="tabpanel"` ile çözmüştü (AP2 borcu) | tarama `panel: {var:false}` kayıtları | A4 |
| 5 | `/portal/parent` boş ("Öğrenci bulunamadı") ve hata durumlarında sayfada `h1` yok (`layout.tsx` yalnız `EmptyState` render eder) | `yonetici /portal/parent: h1=[]` | A5 |

Tarama artefaktları (düzeltme gerektirmez, raporda açıklanır): "Şifreyi göster" etkisiz görünmesi (düğme `type` niteliğini değiştirir, tarama metin karmasını ölçer); `/fees` "İptal"/"kalemlerini düzenle" bulunamaması ("Gecikenleri göster" süzgeci satırı gizler); `/attendance/alerts › Hatalı & İptal` ve `/settings/kayit/kvkk` hata metni eşleşmeleri (açıklama metinleri "başarısız"/"yalnız gerçekten" içerir).

## 3. Koşu A — beş düzeltme (iki Sonnet, tek koşu)

### A1 — Aidat listesinde "Resmî yazı hazırla" düğmesi rol kapısı (bulgu 1)

`apps/web/src/routes/fees/index.tsx`:

- `InvoiceTableRowProps`'a `resmiYaziGorunur: boolean` alanı eklenir (mevcut `canManage` alanının hemen altına; yorum: EF `official-letter` Kapı 1a `ROL_KUMELERI.personel` [owner/admin/teacher] + `children_select` RLS muhasebeyi dışlar — `@shared/permissions` `org.staff` aynı küme).
- `FeesPage` içinde `const resmiYaziGorunur = can('org.staff');` (mevcut `const yetkili = can('fees.manage');` satırının hemen altına).
- `VeriTablosu`'nun `kartlar` dizisindeki `<InvoiceKart …>` ve `children` içindeki `<InvoiceTableRow …>` çağrılarına `resmiYaziGorunur={resmiYaziGorunur}` geçirilir.
- `InvoiceTableRow` ve `InvoiceKart` içinde `<Button … onClick={onResmiYazi} aria-label={OFFICIAL_LETTER_MOUNT.satirAria(…)} …>` düğmesi `{resmiYaziGorunur ? (<Button …>…</Button>) : null}` ile sarılır. Düğmenin sınıfları, ikonu, `title` ve `aria-label` değişmez.
- `resmiYaziChildId` durumu ve `<ResmiYaziModal …>` mount'u DEĞİŞMEZ (muhasebede hiçbir zaman açılmaz).

Testler:

- `apps/web/tests/routes/fees-index.test.tsx` — yeni `describe('FeesPage — Resmî yazı düğmesi rol kapısı (G98 A1)')`:
  1. owner (varsayılan `orgValue()`), `fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir' })` → `screen.getByRole('button', { name: OFFICIAL_LETTER_MOUNT.satirAria('Elif Demir') })` VAR.
  2. accounting (`orgValue({ organization: membership('accounting'), memberships: [membership('accounting')] })`, aynı fatura) → aynı düğme `queryByRole` ile YOK; `FEES_METIN.faturalar.tahsilat.baslik` düğmesi hâlâ VAR (satır eylemleri kaybolmaz). Kırmızı-önce: bu test üretim değişikliğinden önce kırmızı.
- `apps/web/tests/routes/fees-kart.test.tsx` (sayfayı `useKartGorunumu` `true` mock'uyla render eden mevcut dosya — kart yolu): owner → ilk `listitem` içinde (`within`) `OFFICIAL_LETTER_MOUNT.satirAria('Elif Demir')` düğmesi VAR; accounting → YOK, `FEES_METIN.faturalar.tahsilat.baslik` düğmesi VAR. Kırmızı-önce: accounting kart testi üretim değişikliğinden önce kırmızı.

### A2 — Duyurular "Analitik" sekmesi yalnız `analytics.view` iznine (bulgu 3)

`apps/web/src/features/announcements/components/sekme-cubugu.tsx`:

- `SekmeCubuguProps`'a `gizliSekmeler?: readonly DuyuruSekmeId[]` (varsayılan `[]`) eklenir; bileşen `sekmeler={SEKMELER.filter((s) => !gizliSekmeler.includes(s.id))}` geçirir. `SEKMELER` sırası ve etiketleri değişmez. Dosya başı yorumundaki "5 sekme" anlatımına bir cümle: Analitik yalnız `analytics.view` iznine sahip rollerde görünür (routes/announcements/index.tsx).

`apps/web/src/routes/announcements/index.tsx`:

- `const analitikGorunur = can('analytics.view');` (`canCreate` satırının altına).
- `const gizliSekmeler: readonly DuyuruSekmeId[] = analitikGorunur ? [] : ['analitik'];`
- `sekme` türetimi: `sekmeParam` geçerli sayılmak için `DUYURU_SEKME_KIMLIKLERI` içinde olmalı VE `gizliSekmeler` içinde OLMAMALI; aksi hâlde `baslangicSekme`. (`/announcements?sekme=analitik` yer imiyle gelen öğretmen Pano'ya düşer; `setSearchParams` çağrılmaz — mevcut "geçersiz değer sessizce düşer" kalıbı.)
- `<SekmeCubugu aktif={sekme} onSecim={sekmeSec} gizliSekmeler={gizliSekmeler} />`.
- `{sekme === 'analitik' ? <AnalitikSekmesi /> : null}` ve `AnalitikSekmesi`'nin kendi `UnauthorizedState` dalı DEĞİŞMEZ (derinlemesine savunma).

`apps/web/src/features/announcements/messages.ts` başlık yorumu (satır ~7-12): "5 sekme artık 4 gerçek + 1 Yakında" cümlesine "(Analitik yalnız owner/admin'de görünür — G98)" eklenir; yalnız yorum.

Testler, `apps/web/tests/routes/announcements-index.test.tsx`:

1. Mevcut "5 sekme render eder (4 gerçek + 1 Yakında), Pano varsayılan aktif" testi owner'da AYNEN yeşil kalır.
2. Yeni: teacher (`orgValue({ organization: membership('teacher'), memberships: [membership('teacher')] })`) → `tablist` içindeki `tab` adları tam olarak `[pano, olustur, incele, topluIletisim]` (Analitik YOK). Kırmızı-önce.
3. Yeni: teacher + `renderPageAt('/?sekme=analitik')` → seçili tab Pano (`aria-selected="true"`), `mockedFetchAnnouncementAnalytics` HİÇ çağrılmaz, `ANNOUNCEMENTS_METIN.analitik.yetkisiz.baslik` metni ekranda YOK. Kırmızı-önce.
4. Mevcut "Analitik sekmesi (G87 Dalga C)" owner testleri değişmez.

### A3 — Gelişim Raporu: görüntüleme dalı salt-okunur nottan önce (bulgu 2)

`apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx`, `CardContent` içindeki üçlü dal (bugün `!yazabilir ? not : viewingReport ? görüntüleme : kompozer`):

- Yeni sıra: `viewingReport ? (görüntüleme bloğu) : !yazabilir ? (<p>{GELISIM_METIN.saltOkunurNot}</p>) : (kompozer)`. Görüntüleme bloğunun içeriği (ad, dönem, hazırlayan, `Badge tone="success"`, gövde, `GELISIM_METIN.liste.kapat` düğmesi) DEĞİŞMEZ. Dal üstündeki yorum, görüntülemenin her rolde çalıştığını, salt-okunur notun yalnız görüntüleme yokken gösterildiğini anlatır.

Testler, `apps/web/tests/routes/teacher-portal-gelisim.test.tsx` "rol kapısı" grubuna:

1. Yeni: `yazabilir: false`, `mockedFetchHealthProfiles` `[child()]`, `mockedFetchDevelopmentReports` `[report({ id: 'r-yayin', status: 'published', publishedAt: '2026-08-02T00:00:00.000Z', body: 'Yayınlanmış rapor gövdesi.' })]` → `GELISIM_METIN.liste.goruntuleAria('Ayşe Yılmaz')` düğmesine tıkla → `'Yayınlanmış rapor gövdesi.'` ekranda, `GELISIM_METIN.liste.kapat` düğmesi VAR, `GELISIM_METIN.saltOkunurNot` ekranda YOK; Kapat'a tıkla → not geri gelir, gövde kaybolur. Kırmızı-önce (bugün gövde hiç görünmez).
2. Yeni: `yazabilir: true`, aynı rapor → aynı tıklama → gövde ekranda, `GELISIM_METIN.compose.editorEtiketi` alanı YOK (kompozer görüntüleme sırasında gizli); Kapat → kompozer geri gelir.
3. Mevcut "teacher DEĞİL (yazabilir=false) …" testi AYNEN yeşil.

### A4 — Üç filtre çubuğunda tabpanel bağı (bulgu 4)

Kalıp (`apps/web/src/routes/admin/requests.tsx:118,397-411` ve `admin/support/index.tsx` başlık yorumu): her `TabsTrigger` `aria-controls={listeId}`; süzülen listeyi taşıyan kapsayıcı `id={listeId} role="tabpanel"`. Radix `TabsTrigger` kendi `aria-controls`'unu prop spread'inden ÖNCE yazdığından prop ezer. Bu üç bileşen yeniden kullanılabilir/aynı sayfada başka sekme çubuğuyla birlikte olduğundan id `React.useId()` ile üretilir (statik dize DEĞİL).

1. `apps/web/src/routes/calendar/index.tsx`: `const listeId = useId();` (bileşen gövdesinde, hook sırasına uygun yer); altı `TabsTrigger` (`TUM_TURLER` + `EVENT_TYPES.map`) `aria-controls={listeId}`; `<div className="flex flex-col gap-3 xl:col-span-2">` (etkinlik kartları / boş durum kapsayıcısı) `id={listeId} role="tabpanel"` alır. "TabsContent BİLEREK yok" yorumu, panelin artık bu kapsayıcı olduğunu söyleyecek şekilde güncellenir.
2. `apps/web/src/features/leave/components/izin-listesi.tsx`: `const listeId = useId();`; `TUMU` + `STAFF_LEAVE_STATUSES.map` tetikleyicileri `aria-controls={listeId}`; üçlü dal (`leaves.length === 0 ? EmptyState : filtered.length === 0 ? <p> : <ul>`) `<div id={listeId} role="tabpanel">` içine alınır (sınıf eklenmez; `CardContent`'in `gap-4`ı korunur). Başlık yorumundaki "TabsContent YOK" cümlesi güncellenir.
3. `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx`: `const kategoriPanelId = useId();`; `KATEGORI_TUMU` + `KATEGORILER.map` tetikleyicileri `aria-controls={kategoriPanelId}`; `<div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">` `id={kategoriPanelId} role="tabpanel"` alır.

Testler (her biri kırmızı-önce):

- `apps/web/tests/routes/calendar.test.tsx` yeni test: liste yüklendikten sonra `tablist` içindeki HER `tab`ın `aria-controls` değeri `document.getElementById(...)` ile bulunur, bulunan öğe `role="tabpanel"` taşır ve `EVENT_TYPE_LABELS.resmi_tatil` sekmesine tıklandıktan sonra süzülen kartlar bu öğenin İÇİNDEDİR (`within(panel)`).
- `apps/web/tests/routes/leave.test.tsx` yeni test: aynı iddia; panel `data-testid="izin-satiri"` satırlarını içerir.
- `apps/web/tests/routes/announcements-new.test.tsx` yeni test: Oluştur sekmesinde `ANNOUNCEMENTS_METIN.sablon.kategoriTumu` tetikleyicisinin `aria-controls`'u `role="tabpanel"` taşıyan bir öğeye çözülür ve hazır şablon düğmeleri onun içindedir. Dış duyuru paneli ile iç kategori paneli AYNI anda iki `tabpanel`dir — bu testte `screen.getByRole('tabpanel')` KULLANILMAZ (`within(document.getElementById(...))`).
- `apps/web/tests/routes/announcements-index.test.tsx` "G93-B-2 — panel sarmalayıcısı" testi Pano'da koşar (tek panel) — DEĞİŞMEZ.

### A5 — Veli portalı boş/hata durumunda sayfa başlığı (bulgu 5)

- `apps/web/src/features/parent-portal/messages.ts`: `PARENT_PORTAL_METIN`'e üst düzey `sayfaBasligi: 'Veli Portalı'` anahtarı (`banner` bloğunun hemen üstüne; yorum: boş/hata durumlarında `PageContainer title` — banner bu durumlarda render edilmez).
- `apps/web/src/routes/portal/parent/layout.tsx`: `status === 'error'` ve `cocuklar.length === 0` dallarındaki `<PageContainer>` → `<PageContainer title={PARENT_PORTAL_METIN.sayfaBasligi}>`. Yükleniyor dalı ve ana dal (PortalBanner kendi `h1`'ini taşır) DEĞİŞMEZ. Dosya başı yorumuna bir cümle.

Testler, `apps/web/tests/routes/parent-portal.test.tsx` "boş/yükleniyor/hata" grubu: boş ve hata testlerine `screen.getByRole('heading', { level: 1, name: PARENT_PORTAL_METIN.sayfaBasligi })` iddiası; `tests/h1-parite-guard.test.ts` ve `tests/routes/veli-portal-layout.test.tsx` yeşil kalır (Bugün'de tek `h1` = karşılama metni).

### Kabul ölçütleri — A

1. `cd apps/web && npx vitest run tests/routes/fees-index.test.tsx tests/routes/fees-kart.test.tsx tests/routes/announcements-index.test.tsx tests/routes/announcements-new.test.tsx tests/features/announcements-analitik.test.tsx tests/routes/teacher-portal-gelisim.test.tsx tests/routes/teacher-portal.test.tsx tests/routes/calendar.test.tsx tests/routes/leave.test.tsx tests/routes/parent-portal.test.tsx tests/routes/veli-portal-layout.test.tsx tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/features/sayfa-aciklama-uzunlugu.test.ts` → yeşil.
2. Kırmızı-önce: A1 accounting testi, A2 iki teacher testi, A3 birinci test, A4 üç test üretim değişikliğinden önce kırmızı; komut ve çıktı özeti raporda.
3. `grep -c "resmiYaziGorunur" apps/web/src/routes/fees/index.tsx` ≥ 6 (prop tanımı, hesap, iki geçiş, iki koşul). `grep -c "can('org.staff')" apps/web/src/routes/fees/index.tsx` → 1.
4. `grep -n "viewingReport ? (" apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx` satır numarası, `grep -n "!yazabilir ? (" … ` satır numarasından KÜÇÜKTÜR (görüntüleme dalı önce).
5. `grep -c 'role="tabpanel"' apps/web/src/routes/calendar/index.tsx apps/web/src/features/leave/components/izin-listesi.tsx apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx` → her dosyada 1; `grep -c "aria-controls={" …` → calendar 2, izin-listesi 2, sablon-kutuphanesi 2 (statik tetikleyici + map içindeki tetikleyici).
6. `grep -c "sayfaBasligi" apps/web/src/routes/portal/parent/layout.tsx` → 2.
7. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0.
8. Opus kapısı: `npx -y supabase@2.116.0 db reset` (tarama yerel demo verisini değiştirdi) → `npm run build` → `npx playwright test --config=e2e/playwright.config.ts e2e/muhasebe.spec.ts e2e/aidat-kalemler.spec.ts e2e/duyuru-analitik.spec.ts e2e/iletisim.spec.ts e2e/operasyon.spec.ts` → yeşil.
9. `git diff --name-only` yalnız Kapsam A.

### Kapsam — A

Sonnet-A (aidat + duyurular): `apps/web/src/routes/fees/index.tsx`, `apps/web/tests/routes/fees-index.test.tsx`, `apps/web/tests/routes/fees-kart.test.tsx`, `apps/web/src/features/announcements/components/sekme-cubugu.tsx`, `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx`, `apps/web/src/features/announcements/messages.ts` (yalnız yorum), `apps/web/src/routes/announcements/index.tsx`, `apps/web/tests/routes/announcements-index.test.tsx`, `apps/web/tests/routes/announcements-new.test.tsx`.

Sonnet-B (öğretmen portalı + takvim + izin + veli portalı): `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx`, `apps/web/tests/routes/teacher-portal-gelisim.test.tsx`, `apps/web/src/routes/calendar/index.tsx`, `apps/web/tests/routes/calendar.test.tsx`, `apps/web/src/features/leave/components/izin-listesi.tsx`, `apps/web/tests/routes/leave.test.tsx`, `apps/web/src/features/parent-portal/messages.ts`, `apps/web/src/routes/portal/parent/layout.tsx`, `apps/web/tests/routes/parent-portal.test.tsx`.

### Yasaklar — A

`supabase/**`; `packages/shared/**` (izin kataloğu değişmez — `org.staff` mevcut); `features/official-letter/**` (modal muhasebe için uyarlanmaz); `features/announcements/components/analitik-sekmesi.tsx`; `components/ui/**`; `app.css`; e2e spec dosyaları; "Yakında" yer tutucuları (Toplu İletişim, kanal seçenekleri, SMS/WhatsApp düğmeleri); `SEKMELER` sırası/etiketleri; başka ekranlardaki düğme adları.

## 4. Kapanış (Fable)

1. Kapılar: build · lint · tsc · tam vitest · `check:bundle` · `db reset` → `test db` → tüm e2e (28 spec).
2. Doğrulama taraması: `node node_modules/.tarama/buton-sekme-tarama.mjs --rol=yonetici,ogretmen,muhasebe --deny=dar` yalnız `/fees`, `/announcements`, `/portal/teacher`, `/calendar`, `/leave`, `/portal/parent` rotaları — bulgu 1-5'in kapandığı tarama çıktısıyla gösterilir (muhasebe `/fees` ağ hatası 0; öğretmen `/announcements` sekme sayısı 4; yönetici "raporunu görüntüle" etkisi `dom`; üç filtre çubuğunda `panel.var=true`; yönetici `/portal/parent` `h1` 1).
3. Doküman: `teknik-mimari.md` (§11.1 #16/#25/#29a/#30 notları, §19 karar satırı), `docs/audit/98-buton-sekme-taramasi.md` (tarama yöntemi, kapsam sayıları, bulgular, artefaktlar, dersler), hafıza.
4. Push ve deploy yok; kullanıcı talebini bekler.

## 5. Review Focus

1. **Muhasebe telefonda (`<768px`, kart görünümü) Aidatlar.** Beklenen: kartta da resmî yazı düğmesi yok — `fees-kart.test.tsx` A1 negatif testi.
2. **Öğretmen `/announcements?sekme=analitik` yer imiyle gelir.** Beklenen: Pano açılır, analitik sorgusu hiç atılmaz — A2 üçüncü test.
3. **Kurucu bir raporu görüntülerken sekmeden ayrılıp geri döner.** Beklenen: bileşen yeniden mount olur, görüntüleme kapanır, liste görünür — mevcut sekme testi (`teacher-portal.test.tsx`) yeşil kalır; ek iddia gerekmez.
4. **Klavye kullanıcısı takvim tür filtresinde ok tuşlarıyla gezer.** Beklenen: her tetikleyicinin `aria-controls`'u var olan panele çözülür — A4 calendar testi `getElementById` iddiası.
5. **Veli hesabı henüz bir çocuğa bağlanmamış.** Beklenen: "Veli Portalı" başlığı + "Öğrenci bulunamadı" boş durumu; Bugün'e yönlendirme/çökme yok — A5 boş durum testi.

## 6. Riskler

| Risk | Erken uyarı | Karşılık |
|---|---|---|
| Duyurular sayfasında iki `tabpanel` (dış + şablon kategorisi) mevcut bir `getByRole('tabpanel')` locator'ını kırar | A kapısındaki vitest + Opus e2e (`duyuru-analitik`, `iletisim`) | Locator'lar `within(getElementById(...))`e daraltılır; e2e'de kırılan varsa bulgu Fable'a devredilir |
| `InvoiceTableRowProps`'a zorunlu prop eklenince başka bir çağıran (showcase dahil) `tsc`'de kırılır | Kabul 7 (`tsc --noEmit`) | `grep -rn "InvoiceTableRow\b\|InvoiceKart\b" apps/web/src` ile tüm çağıranlar bulunur; `routes/fees/index.tsx` dışında çağıran varsa Sonnet raporun `engeller` alanına yazar |
| `h1-parite-guard` `layout.tsx`'teki iki `title` kullanımını sorgular | Kabul 1 | Kural yalnız açıkça boş `title`'ı reddeder; `PageContainer title={…}` dolu |

## 7. Koşu D-1 — Kapsam dışı bulgular (rapor 98 §8)

**Onay (kullanıcı, 2026-10-01):** "Kapsam dışı bulguları çözelim" — rapor 98 §8'deki dört kalem; plan onayı sorusuna yanıt birebir "Onayla, başlat (Önerilen)".

### D1-1 — `analitik.spec.ts` UTC tarih fikstürü (kalem 1)

- `apps/web/e2e/helpers/kurulum.ts`: mevcut özel `istanbulBugunIso(date = new Date())` fonksiyonu `export` edilir; üstündeki yorum "yalnız `devamsizlikUyarisiEkle` kullanır" yerine iki tüketiciyi sayar (`devamsizlikUyarisiEkle` + `analitik.spec.ts`). Gövde DEĞİŞMEZ.
- `apps/web/e2e/analitik.spec.ts`: `import { …, istanbulBugunIso } from './helpers/kurulum';`; satır 65 `const bugun = new Date().toISOString().slice(0, 10);` → `const bugun = istanbulBugunIso();`. Satırın üstüne yorum: ekranın "bu ay" dönemi Europe/Istanbul takvim gününe göre hesaplanır (`features/analytics/donem.ts`), UTC tarihi ayın 1'i 00:00–03:00 İstanbul penceresinde bir önceki ayda kalıp yoklama bloğunu boş bırakıyordu (rapor 98 §5). Başka iddia değişmez.
- `apps/web/e2e/yil-devri.spec.ts:198` ve `duyuru-analitik.spec.ts:148-149` DEĞİŞMEZ (açık borç uyarısı yalnız `status`a bakar; duyuru analitiği ±2 gün tamponlu — yorumunda belgeli).

### D1-2 — `permissions.ts` bayat yorum (kalem 2)

`packages/shared/src/permissions.ts` `org.admin`/`org.staff` üstündeki yorumda "Frontend'de ekran kapısı olarak KULLANILMAZ (yalnız role_can SQL aynasıyla senkron durur)." cümlesi şöyle olur: "Frontend'de de kullanılır: `can('org.admin')` çocuk detayı sözleşme sekmesi (routes/children/detail.tsx) ve evrak ekranı (routes/documents/index.tsx), `can('org.staff')` aidat satırındaki resmî yazı eylemi (routes/fees/index.tsx, G98) — kümeler role_can SQL aynasıyla senkron durur." Diğer cümleler ve değerler DEĞİŞMEZ (yalnız yorum).

### D1-3 — `sekme-cubugu.tsx` bayat başlık (kalem 3)

`apps/web/src/features/announcements/components/sekme-cubugu.tsx` dosya başı yorumundaki Görev 13 sözleşmesi cümlesi ("5 sabit sekme, 3 gerçek (pano/olustur/incele) + 2 Yakında (toplu-iletisim/analitik)" ve "brief AYNEN '3 gerçek + 2 Yakında'") tarihçe olarak işaretlenir: cümle başına "Başlangıçta (Görev 13):" eklenir ve G87/G98 paragrafı (zaten var) güncel durumu anlatır. Kod satırı değişmez.

### D1-4 — Tarama aracı depoya (kalem 4)

- `apps/web/scripts/buton-tarama.mjs` YENİ: Fable'ın oturum-yerel `apps/web/node_modules/.tarama/buton-sekme-tarama.mjs` aracının (Sonnet-B'ye kart ekinde verilir — dosya node_modules altında, okunur) depo sürümü. Davranış aynı: rol × rota, sekme tıklama, kontrol envanteri (`__reactProps$` bağlayıcı), güvenli tıklama etkisi, `--deny=dar|genis`, `--w`, `--rota` (tam eşleşme, `*` önek), `--cikti` (varsayılan `test-results/buton-tarama` — `ui-tarama.mjs` emsali; e2e koşusu bu dizini siler, kalıcı kayıt için `--cikti`), `--base` (varsayılan `http://localhost:5173`). Dosya başı yorumu `ui-tarama.mjs` biçiminde (amaç, kullanım, çıktı, seed hesapları, platform yetkilisi API ile açılır ve e2e teardown deseniyle silinir). `.env` okuma aynen (anahtar yazdırılmaz); service-role yerel demo JWT sabiti `e2e/helpers/kurulum.ts:31-43` ile AYNI gerekçe yorumuyla, `SUPABASE_SERVICE_ROLE_KEY` env'i ezer. Lint: dosya başına `/* global … */` yorumu (`ui-tarama.mjs` emsali; `fetch`, `crypto`, `setTimeout`, `window`, `document`, `getComputedStyle`, `location`, `navigator`, `ResizeObserver`, `MutationObserver`, `NodeFilter` yalnız kullanılanlar); `npx eslint scripts/buton-tarama.mjs` → 0. Tüm `console.log` çıktıları ve yorumlar Türkçe.
- `apps/web/scripts/ozet-uret.mjs` YENİ: `node_modules/.tarama/ozet-uret.mjs`in depo sürümü — `--dizin` argümanı (varsayılan `test-results/buton-tarama`), `ozet.md` yazar ve ekrana basar.
- `apps/web/package.json` `scripts`: `"ui:dugme": "node scripts/buton-tarama.mjs"` ve `"ui:dugme:ozet": "node scripts/ozet-uret.mjs"` (`ui:tara` satırının altına). Bağımlılık YOK.

### Kabul ölçütleri — D-1

1. `cd apps/web && npx eslint e2e/analitik.spec.ts e2e/helpers/kurulum.ts scripts/buton-tarama.mjs scripts/ozet-uret.mjs ../../packages/shared/src/permissions.ts` → 0; `npx tsc --noEmit` → 0; `node --check scripts/buton-tarama.mjs && node --check scripts/ozet-uret.mjs` → 0.
2. `grep -c "istanbulBugunIso" apps/web/e2e/analitik.spec.ts` → 2 (import + kullanım); `grep -c "toISOString" apps/web/e2e/analitik.spec.ts` → 0; `grep -c "^export function istanbulBugunIso" apps/web/e2e/helpers/kurulum.ts` → 1.
3. `git diff -U0 packages/shared/src/permissions.ts apps/web/src/features/announcements/components/sekme-cubugu.tsx | grep -E '^[-+]' | grep -vE '^(\+\+\+|---)' | grep -vE '^[-+]\s*(//|\*|/\*)'` → 0 satır (yalnız yorum); `grep -c "KULLANILMAZ (yalnız role_can" packages/shared/src/permissions.ts` → 0.
4. `grep -c '"ui:dugme"' apps/web/package.json` → 1; `grep -c "test-results/buton-tarama" apps/web/scripts/buton-tarama.mjs` ≥ 1; `grep -c "__reactProps" apps/web/scripts/buton-tarama.mjs` ≥ 1; betikte anahtar değeri yazdıran `console.log(…ANON…|…SERVICE…)` satırı 0 (Opus okur).
5. Opus kapısı: `cd apps/web && npx playwright test --config=e2e/playwright.config.ts e2e/analitik.spec.ts e2e/uyarilar.spec.ts` → yeşil (`uyarilar.spec` `devamsizlikUyarisiEkle` üzerinden aynı yardımcıyı tüketir; önce `npm run build`; db reset gerekmez).
6. `cd apps/web && npx vitest run tests/shared tests/e2e-fikstur-deseni.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/routes/announcements-index.test.tsx` → yeşil.
7. `git diff --name-only` yalnız Kapsam D-1 (yeni iki betik dahil).

### Kapsam — D-1

Sonnet-A: `apps/web/e2e/helpers/kurulum.ts`, `apps/web/e2e/analitik.spec.ts`, `packages/shared/src/permissions.ts` (yalnız yorum), `apps/web/src/features/announcements/components/sekme-cubugu.tsx` (yalnız yorum).
Sonnet-B: `apps/web/scripts/buton-tarama.mjs` (yeni), `apps/web/scripts/ozet-uret.mjs` (yeni), `apps/web/package.json` (yalnız iki script satırı).

### Yasaklar — D-1

`supabase/**`; `apps/web/src/**` (sekme-cubugu yorumu hariç); diğer e2e spec'leri; `eslint.config.js` (global eklemek yerine dosya başı `/* global */`); yeni bağımlılık; `.env`; betikte anahtar yazdırma; `test-results/` dışına varsayılan çıktı.

### Kapanış — D-1 (Fable)

Gerçek duman: `npm run dev` + `npm run ui:dugme -- --rol=anonim,muhasebe --deny=dar "--rota=/login,/fees"` → muhasebe `/fees` resmî yazı düğmesi 0, ağ hatası 0; `ui:dugme:ozet` çalışır. Doküman: teknik-mimari §9.5'e tarama araçları cümlesi (`ui:tara`, `ui:dugme`), §19 D-1 satırı, rapor 98 §9; commit.
