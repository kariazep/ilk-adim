# 28 · G28 Adım 3 — Düzen katmanı planı (ONAYLI) + K4-C ön-adımı

**Tarih:** 2026-08-18 · **Dal:** `feat/g28-tasarim-uygulama` (Adım 2 üstüne, uç `c51fd03`)
**Kullanıcı kararları (2026-08-18):**
1. Adım 3 planı ONAYLI (aşağıdaki 6 kalem).
2. PageContainer mobil dolgusu: **`p-4 md:p-6`** (360px'te kenar 24→16px).
3. **ÖNCE K4-C "AppShell lazy"** — Adım 3'ten önce, ayrı ön-adım olarak (bundle boşluğu 174 bayt;
   kullanıcı valfi şimdi açmayı seçti).

## K4-C ön-adımı — AppShell tembel yükleme (G25/G27'den devreden öneri kartı)

- Amaç: `AppShell → Sidebar + Topbar + nav-items + nav ikonları` zincirini entry chunk'ından
  (bugün 144.55 KB gz'nin içinde) tembel chunk'a taşımak; entry'de auth-öncesi kritik yol
  (AuthLayout + LoginPage + guard'lar — `router.tsx:22-33` gerekçesi) KALIR.
- Davranış etkisi: girişten kabuğa İLK geçişte kısa bir yükleme ara durumu olabilir — fallback
  sade olmalı (boş kabuk iskeleti/Skeleton; spinner cümbüşü YOK), reduced-motion saygılı.
- Ölçüm zorunlu: önce/sonra `check:bundle` + yeni boşluk raporu. Bütçe scripti entry
  `<script type="module">` + `modulepreload` sayar (`scripts/check-bundle-budget.mjs:5-18`) —
  lazy chunk'ın modulepreload'a SIZMADIĞI kanıtlanmalı.
- Testler: `tests/ui/layout.test.tsx` (1115 satır) `renderShell` doğrudan AppShell import eder —
  kırılmamalı; e2e spec'leri (`apps/web/e2e/`) taranıp seçici/zamanlama riski raporlanmalı.
- Teknik yöntem seçimi (React.lazy+Suspense vs route-level `lazy:`) OPUS'ta; gerekçelendirilir.

## Adım 3 iş kalemleri (K4-C bittikten ve incelendikten sonra)

| # | İş | Dosya | Not |
|---|---|---|---|
| 1 | Çift-h1 kökü: sidebar `<h1>`→`<p>` + kabukta seviye-1 başlık = 1 kalıcı kapısı | `sidebar.tsx:415` + layout testi | görünüm aynı; bugün hiçbir test h1 saymıyor |
| 2 | Dokunma hedefleri: hamburger + masaüstü menü düğmesi `sm`→`md` (test seçicisi `md:inline-flex` KORUNUR); `PORTAL_ITEM_BASE`'e `min-h-touch … md:min-h-0`; ThemeToggle aynı kalıp; DEV Showcase linkine odak halkası | `topbar.tsx:128,166-175` · `sidebar.tsx:93-95,456-459` · `theme-toggle.tsx:18-19` | DEV linki prod'a girmez |
| 3 | Boşluk ritmi sözleşmesi (yalnız kural + doküman): bölüm-arası `gap-6`, kart içi `gap-4`, satır içi `gap-2/3`; `space-y-*` yeni kodda kullanılmaz | teknik-mimari §9 | 29 rotanın uyarlaması Adım 4 |
| 4 | PageContainer `p-6` → `p-4 md:p-6` (karar md.2) | `page-container.tsx:22` | kök sınıf test kilidi YOK — güvenli |
| 5 | Showcase `duzen` bölümü: PageContainer/PageHeader/ThemeToggle sergisi + bayat "11 bölüm" test yorumu kontrolü | showcase dosyaları | dev-only, prod maliyeti sıfır |
| 6 | Nota geçenler (DOKUNULMAZ): sidebar/topbar farklı odak renkleri (zeminler farklı — doğru); kategori-aktif ham opaklık katmanları (İlkadım deseni, kontrast-kilitli); topbar sticky değil (davranış — kapsam dışı); `admin/organizations` elle çerçeve → Adım 4 devri | — | — |

## Kalite kapıları

- [ ] layout.test.tsx + sidebar.test.tsx kırmızısız; `masaustuMenuDugmesi()` seçicisi (`md:inline-flex`) çalışır kalır
- [ ] Bundle HER commit sonrası ölçülür; K4-C sonrası yeni boşluk raporlanır; Adım 3'te artış → DUR
- [ ] e2e spec taraması (Opus) — kırılgan seçici varsa rapora
- [ ] Kapanışta Playwright: masaüstü + mobil Sheet + 360px + iki tema
- [ ] teknik-mimari ilgili bölümler güncel

## Yapma

- Sekme dili tekleştirme, rota/ekran uyarlamaları, veli portalı bölünmesi YOK (Adım 4+).
- Topbar'a sticky/fixed YOK. Sidebar bilgi mimarisi (nav ağaçları) DEĞİŞMEZ.
- K4-C dışında hiçbir mimari/davranış değişikliği YOK.
