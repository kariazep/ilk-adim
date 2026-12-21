# 59 · Evrak Modülü Devirleri — Kapanış Raporu (G59)

**Tarih:** 2026-09-10 (Dalga E eki 2026-09-12) · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Plan:** `docs/superpowers/plans/2026-09-10-g59-evrak-devirleri.md` ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 4 (G59 yarısı) ·
**Yöntem:** `fable-opus-sonnet` × 5 koşu (Dalga A, B, D, E, E·E-1); beşi de Opus denetiminden tur 0'da geçti,
her koşuda kanıtlar Opus tarafından bağımsız yeniden üretildi. Dalga C (görsel tur) Fable'ın
Playwright MCP ile yerel yığında koştuğu doğrulama turudur, kod yazılmadı. Toplam alt-ajan maliyeti
≈ 2,03 M token / 20 ajan / ~64 dk duvar saati (Dalga E 2026-09-12: 0,37 M / 4 ajan / 10,7 dk; E-1: 0,31 M / 4 ajan / 7,8 dk).

## §1 Kapsam, keşif ve kararlar

Yol haritası Faz 4'ün G59 yarısı (madde 4.1–4.5) keşfe karşı doğrulandı. **Beş maddenin
dördü büyük ölçüde bayat çıktı** — G45 Faz 2/3 (2026-09-04/05) bunları kapatmış, yol haritası
envanteri (2026-09-09) G45 raporunun §9/§10 bölümlerini değil §5 devir listesini okumuştu:

| Roadmap kalemi | Gerçek durum | Kapatan iş / kanıt |
|---|---|---|
| 4.1 Dört durumlu hücre + Onayla/Düzeltme iste menüsü + katalog-kolonlu matris | **KOD KAPANMIŞ** — hücre `bekleniyor⇄teslim_edildi` toggle + `EvrakHucreMenu` (Onayla / Onayı kaldır / Düzeltme iste / Görüntüle), kolonlar katalogdan, satır detayı, URL filtreleri, sıralama. Yalnız **görsel tur** açıktı (Faz 2 tarayıcısız koştu) → bu raporun §4'ü | G45 Faz 2 Görev 5-8; `evrak-matrisi.tsx`, `evrak-hucre-menu.tsx`, `evrak-satir-detay.tsx` |
| 4.2(a) `shift` filtresi kararı | **KARARLA KAPANMIŞ** — vardiya filtresi KALICI kaldırıldı, yerine sınıf filtresi; `shift` RPC'ye eklenmedi | K-G45-9 (2026-09-04) |
| 4.2(b) Dosya görüntüleme dar RPC/EF | **KAPANMIŞ** — `fetchDocumentFilePath` tek satır + `acDocumentDosyasi` → `log_pii_view` → `signDocumentView`; roster RPC `file_path` taşımaz | E16, Faz 2 Görev 4 |
| 4.2(c) Tebliğ modalı iletişim sorgusunun RPC'ye taşınması | **KARARLA KAPANMIŞ** — TAŞINMAZ (cila, kırık değil) | E17 |
| 4.3 Toplu tebligat | **KAPANMIŞ** — "Filtrelenenlerin Tümüne Tebligat (N)" düğmesi, sayfa başına `TebligatYazisiPrint`, `communication_logs`'a TEK satır (`yazdirildi`, `recipient_count=N`, arama terimi maskeli). Roadmap'in `uretildi` kanal adı uygulamada `yazdirildi` (E34 kararı) | G45 Faz 3 Görev 12; `evrak-ozet.tsx`, `documents.test.tsx` 10 test |
| 4.5 `document_catalog_org_idx` kaldırma · `save_document_catalog` sınırlarının RPC'ye taşınması | **KAPANMIŞ** | Faz 2 Görev 11, `20260904120000` |
| 4.5 `sign-view` `pii.viewed` audit'i | **KAPANMIŞ** — İSTEMCİDEN yazılır (`acDocumentDosyasi` imzadan önce `log_pii_view('child_document','file_path')`). EF'teki "kapsam dışı" yorumu bayat bir nottu, Dalga B'de güncellendi | E15, `20260904110000` |

**Gerçek açık iş (bu görevin kapsamı):** 4.4 `get_document_compliance` performans ölçümü +
matriste sayfalama · 4.5 `child_documents.is_submitted` düşürme · 4.1'in görsel turu.
**4.6 G46** (belge üretimi) plana GİRMEDİ — yol haritası kuralı gereği brainstorming → spec →
plan zinciriyle ayrı açılır (kart üç ürün kararı istiyor).

**Kullanıcı kararları (2026-09-10, "Onaylıyorum"):**

| # | Karar | Uygulanan |
|---|---|---|
| D1 | Matris sayfalaması: istemci "birikimli liste" (50 satır + "N öğrenci daha göster"), URL parametresi yok, RPC değişmez | Dalga A Görev A2 |
| D2 | SQL ölçüm eşiği: 520 çocukta RPC ≤ 300 ms ve planda `external merge` yok → **E19: RPC'ye sayfalama EKLENMEZ** | Dalga A Görev A1 — eşik sağlandı (§3) |
| D3 | `is_submitted` DÜŞÜR (migration + 5 pgTAP fikstürü + seed + doküman senkronu) | Dalga B |
| D4 | Görsel tur Fable'ın Playwright MCP'siyle yerel yığında; kusur bulunursa düzeltme ayrı karar | Dalga C — 4 bulgu; C-1/C-2/C-3 kullanıcı talebiyle Dalga D'de KAPANDI, C-4 açık (§4/§7) |

## §2 Teslim (commit'ler, `dev`)

| Commit | İçerik |
|---|---|
| `2603b37f` | docs(g59): plan — Faz 4 keşfi, D1-D4 kararları |
| `14aa3406` | chore(g59): `supabase/perf/g59_uyum_olcum.sql` — 520 çocuk fikstürü, BEGIN…ROLLBACK, pgTAP süiti dışında |
| `b667f368` | feat(g59): evrak matrisinde birikimli liste — `SAYFA_BOYUTU=50` (`filtreler.ts`), `evrak-matrisi.tsx` alt şeridi, 2 metin anahtarı, 4 rota testi |
| `7ee6a838` | refactor(g59): migration `20260911100000_g59_is_submitted_dusurme.sql` — `set_child_document` `is_submitted`siz (aynı imza, `not exists` teacher daraltması, üçlü revoke), `drop column`; pgTAP 34/44/72/101/103 + `seed.sql` `durum` diline |
| `639912dc` | docs(g59): `is_submitted` izleri — EF/showcase/istemci yorumları, test adı, teknik-mimari §7.2r KK3 (geçmiş kip) + RPC tablosu + devir maddesi |
| `48d4f9db` | docs(g59): kapanış raporu, teknik-mimari §19 + E19, yol haritası Faz 4, CLAUDE.md damga notu |
| `6fe736b7` + `602313b1` | docs(g59) Dalga D planı · fix(g59) C-1/C-2/C-3 — `relative` sarmalayıcı + `data-testid`, kontrollü menü `open` state + `handleDialogOpenChange`, `'GECİKEN BELGE'`; 3 test + 1 assert |
| `95961c33` + `64972937` | docs(g59) Dalga E planı · fix(g59) C-4 — Eylemler `th`/`td` `sticky right-0 z-10` opak zemin, `::after` kenar çizgisi, `::before` hover tonu + `tr group`, `data-testid="evrak-eylem-hucre"`; `documents.test.tsx` 2 bekçi (66/66) |
| `f150cfb3` + `1580e6e2` | docs(g59) Dalga E · E-1 planı · fix(g59) E-1 — `sticky right-0 z-10` yalnız `md:` (768 px+); testler `md:sticky` + `not.toHaveClass('sticky')` (66/66) |

Dosya sahipliği her dalgada Opus tarafından `git status --porcelain` + `git diff --name-only` ile
doğrulandı: Dalga A 5 dosya, Dalga B 13 dosya, Dalga D 4 dosya, atanmamış dosya yok; G21 şoför dosyaları
(`driver_documents.is_submitted`) hiç dokunulmadı.

## §3 Ölçümler

**`get_document_compliance` — 520 çocuk fikstürü (yerel Docker, PostgreSQL 17, `db reset` sonrası,
BEGIN…ROLLBACK içinde; Sonnet-A koşumu, Opus ±%50 bandında yeniden üretti):**

| Senaryo | Ölçüm (ms) | Not |
|---|---|---|
| 6 aktif belge (3120 hücre), 4 çağrı | 192 / 162 / 150 / 162 | ilk çağrı ısınma; p50 ≈ 162 |
| 9 belge (4680 hücre), 3 çağrı | 224 / 197 / 195 | p50 ≈ 197 |
| `get_pending_counts` (KK6 kopya CTE) | 12.8 | `eksik_evrak` = 476 |
| Dış `EXPLAIN` (Function Scan) | 161.9 | `Buffers: shared hit=10137` |
| İç sorgu çıplak `EXPLAIN` | 165.8 | `Sort Method: quicksort Memory: 728kB` — `external merge` YOK; `child_documents` erişimi `Index Scan using child_documents_organization_id_child_id_doc_type_key` |
| Opus tekrar (taze `db reset`) | 123 / 128 / 123 · 183 / 189 / 191 | bant içinde |

**E19 sağlandı:** her iki senaryoda p50 < 300 ms, planda disk-tabanlı sort yok → RPC'ye sayfalama
eklenmedi, KK6 "tek uyum CTE'si" korundu.

**Metodoloji notları (Opus denetimi, düşük ciddiyet — rapora kayıt):**
- Ölçüm **ANALYZE'siz, bayat istatistik** planıyla alınmıştır (3 satırlık tohum istatistiği).
  Opus fikstürden sonra `analyze public.children; analyze public.child_documents;` ekleyip ölçtüğünde
  süre **51-61 ms**'ye düşüyor — raporlanan sayılar karamsar taraftadır; üretimde autovacuum'lu
  gerçek plan daha hızlıdır.
- Betik `db reset` YAPMADAN (önceki koşumun ölü tuple'ları üzerinde) koşulursa 6 belge 560-600 ms,
  9 belge 945-955 ms çıkıyor — eşiğin üstünde. Betiğin başlık yorumu "db reset sonrası koşulur"
  der; sayı ancak bu ön koşulla yeniden üretilebilir.
- Bayat istatistikte planlayıcı `roster` CTE'sini (iki kez referanslandığı için materyalize)
  rows=1 sanıp `roster r × roster r_1` iç içe döngü seçiyor: `Rows Removed by Join Filter: 273006`
  (523 × 523). Bu plan çocuk sayısında **O(n²)**; taze istatistikte hash join'e geçtiğinden
  üretim riski küçük, ama 2000+ çocuklu bir org'da ilk `analyze`den önce yavaş bir pencere
  olabilir. `get_document_compliance` gövdesine dokunmak bu görevin kapsamı dışıydı → §7 devir.

**İstemci mount sınırı (vitest, Dalga A Görev A2):** 120 satır × 2 belge fikstüründe ilk render
50 satır / 100 hücre menüsü (`SAYFA_BOYUTU × belge sayısı`), "50 öğrenci daha göster" → 100 →
"20 öğrenci daha göster" → 120, düğme kaybolur; arama yazınca 50'ye döner; toplu tebligat sayacı
120 (seçim kümesi sayfalamadan etkilenmez).

**Tam kapı (Fable, Dalga B sonrası):** `tsc --noEmit` temiz · `npm run lint` temiz ·
vitest **290 dosya / 5569 test** yeşil · `npm run build` ✓ · `check:bundle` **244.15 / 260 KB** gzip ·
pgTAP **112 dosya / 5449 assert** PASS (`db reset` + `test db`) · `deno check` (Opus,
`npx -y deno@2.9.6`) temiz · `migration-not-in-guard` yeşil.

## §4 Görsel tur (Dalga C, D4a — Fable, Playwright MCP, yerel yığın)

**Ortam:** `npm run dev` (5173) + yerel Supabase (`db reset` sonrası tohum), giriş
`demo-mudur@ornek.local`, `/documents`. Dört durum + gecikmiş hâl için: Elif Aşı Kartı → menü →
Onayla (`onaylandi`); Elif KVKK → Düzeltme iste + gerekçe (`duzeltme_istendi`); Can Acil Form →
tıklama (`teslim_edildi`); Can'ın `enrollment_date`'i psql ile 90 gün geriye çekildi (4 belgesi
"60 gün gecikti"). Tur sonunda `db reset` ile tohum geri alındı. Sekiz görüntü scratchpad'de:
`59-documents-{acik,koyu}-{1280,375}[-ust].png` (fullPage değil, viewport — hafıza dersi).

| Kontrol (spec §7) | Sonuç |
|---|---|
| Dört durum + gecikmiş hâl beş farklı simge/tone ile ayırt ediliyor | **EVET** — Circle/nötr (bekleniyor), Check/info-mavi (teslim), CheckCheck/success-yeşil (onaylandı), RotateCcw/warning-turuncu (düzeltme), AlertTriangle/danger-kırmızı (geciken) — iki temada da |
| Belge türü başlığı semantic tone almıyor | **EVET** — kolon başlıkları düz metin, `title` ile açıklama |
| Koşulsuz boş hücre (RAM Raporu) tire + sr-only | **EVET** — `—` `aria-hidden`, "Bu çocuk için istenmiyor" sr-only; **ama bkz. bulgu C-1** |
| Dokunma hedefleri ≥ 44 px | **EVET** — toggle 44×44, menü 48×44 (ölçüldü) |
| 375 px'te tablo kart içinde yatay kayıyor, filtreler tek kolona iniyor | **EVET** (kart içi `overflow-x-auto`); **ama sayfa gövdesi de yatay kayıyor — bulgu C-1** |
| Koyu temada `bekleniyor` nötr-gri vurgu dengesi | Okunur, ayırt edilir; kasıtlı "alarm değil" tonu. **Ürün onayı 🔒** (teknik-mimari 2026-09-04 satırındaki açık soru sürüyor) |
| Erişilebilir adlar | `"Can Yılmaz — Sözleşme — Bekleniyor — 60 gün gecikti"` biçiminde, durum + gecikme taşınıyor |
| Klavye odağı | Menü düğmesinde görünür odak halkası (koyu temada yeşil) |

**Bulgular — C-1/C-2/C-3 KAPANDI 2026-09-10 (Dalga D, kullanıcı talebi "Görsel turda bulunan 3 kusuru
kapat"; commit `602313b1`; Workflow tur 0, ≈0,37 M token). C-4 Dalga E ile KAPANDI 2026-09-12 (tablonun altında).** Tarayıcı
yeniden doğrulaması (375 px, aynı yerel yığın): `documentElement.scrollWidth` 691 → **366**, `window.scrollX`
maks 325 → **0**; "Düzeltme iste → Gönder" ve "→ Vazgeç" sonrası `[role="menu"]` DOM'da YOK,
tetikleyici `aria-expanded="false"`; dördüncü kart "GECİKEN BELGE". Kalıcı bekçiler: `documents.test.tsx`
3 yeni test + 1 assert (68/68). Aşağıdaki tablo bulgu anındaki hâli korur:

| # | Ciddiyet | Bulgu | Kanıt | Öneri |
|---|---|---|---|---|
| C-1 | **orta** | Koşulsuz boş hücrenin `sr-only` span'ı (`position:absolute`) `overflow-x-auto` sarmalayıcısı konumlandırılmış olmadığından kabın dışına taşıyor: `documentElement.scrollWidth` 691 px (viewport 375), `window.scrollX` 325 px'e kadar kayıyor — **sayfa gövdesi yatay kayıyor** (375 ve tabloya sığmayan her genişlikte). Faz 2 Görev 7 kalıntısı | Playwright `evaluate`: taşan tek eleman `span.sr-only` l=690 (3 adet, RAM Raporu kolonu) | `evrak-matrisi.tsx` tablo sarmalayıcısına `relative` (sr-only'nin containing block'u kap olur) — 1 sınıf |
| C-2 | düşük | "Düzeltme iste" → gerekçe → Gönder sonrası hücre menüsü (Radix DropdownMenu) **açık kalıyor** (`onSelect` `preventDefault` menüyü açık tutar, dialog kapanınca menü geri görünür; Escape/dış tıklama ile kapanıyor) | İki kez yeniden üretildi (Elif KVKK, Zeynep Acil Form); `[role="menu"]` dialog kapandıktan sonra hâlâ DOM'da | `evrak-hucre-menu.tsx` — Gönder/Vazgeç sonrası menü `open` state'ini kontrollü kapatmak |
| C-3 | düşük | Özet şeridinde dördüncü kart etiketi "Geciken belge" küçük harf; diğer üçü BÜYÜK ("GENEL EVRAK UYUM ORANI", "EKSİKSİZ EVRAKLI ÖĞRENCİ", "EKSİK EVRAKLI ÖĞRENCİ") | `messages.ts:103` `gecikenEtiket: 'Geciken belge'` | `'GECİKEN BELGE'` |
| C-4 | düşük | 1280 px'te matris kartı içeriğe (~960 px) dar; `min-w-5xl` (1024 px) tabloyu kart içinde yatay kaydırıyor, "Tebliğ Hazırla" kesik görünüyor (kart içi kaydırma çalışıyor, sayfa kaymıyor) | ekran görüntüsü `59-documents-acik-1280.png` | `min-w-5xl` → `min-w-4xl` ya da Eylemler kolonunun daralması; ürün kararı |

**Dalga E (2026-09-12, kullanıcı kararı) — C-4 KAPANDI.** Dört seçenek sunuldu (`min-w-4xl` tabanı ·
yapışkan Eylemler kolonu · ikon düğme + `min-w-4xl` · olduğu gibi); kullanıcı **yapışkan Eylemler kolonu**nu
seçti, tasarım aynı gün onaylandı. Uygulama (`64972937`; plan `95961c33`; Workflow tur 0, 4 ajan, ≈0,37 M token,
10,7 dk): `min-w-5xl` KORUNUR (1280 px'te kart içi ≈48 px yatay kaydırma bilinçli davranış), Eylemler `th`/`td`
`sticky right-0 z-10` opak zeminle (thead `bg-natural-cream`, gövde `bg-natural-surface-raised`), sol kenar çizgisi
`::after` (border-collapse tabloda hücre border'ı sticky hücreyle kaymaz — Chromium), satır hover tonu `::before` +
`tr group` ile satırın %30 tonuyla aynı; içerik `relative` sarmalayıcıda tonun üstünde. Metin/anahtar eklenmedi;
repoda ilk `sticky` ve ilk `before:`/`after:` kullanımı. Bekçiler: `documents.test.tsx` 2 test (başlık `columnheader`
sticky; 50 hücre `evrak-eylem-hucre` sticky + `tr group`), dosya 66/66; design-guard yeşil; `tsc` temiz; build 3,2 s;
lint temiz. Opus'un tek bulgusu (düşük): kabul ölçütü `min-w-5xl` = 1 sağlanmadı, gerçek 2 — ikinci geçiş kartın
"birebir ekle" dediği yorum bloğunda; sınıf kullanımı 1, kod kusuru değil ölçüt hatası (§8).
**Tarayıcı doğrulaması (aynı gün, Playwright MCP, yerel yığın, `demo-mudur`, `/documents`; önce WinNAT engeli —
§8):** 1280×800 açık: kap 965 px, tablo 1024 px (`min-width: 1024px` korunmuş), kart içi taşma **59 px**; Eylemler
hücresi `scrollLeft` 0'da da 59'da da kabın sağ kenarında (`hucre.right` = `kap.right` = `th.right` = 1246 → th/td
hizalı, `sagIcinde`/`solIcinde` true); `position: sticky; right: 0; z-index: 10`, td zemini `rgb(255,255,255)` opak,
th zemini thead ile aynı `rgb(250,248,245)`; `::after` `content: ""`, 1 px, `bg-natural-border-subtle`; `::before`
boşta opacity 0, satır hover'da **1** ve rengi satırın `hover:bg-natural-cream/30` tonuyla birebir
(`oklab(0.98 0.001 0.004 / 0.3)`), `pointer-events: none`, içerik sarmalayıcısı `relative`; düğme kabın içinde;
`documentElement.scrollWidth - innerWidth` = −9 (sayfa kaymıyor, C-1 gerilemesi yok). 1280 koyu: td zemini kart
zeminiyle aynı `rgb(22,33,27)`, th thead ile aynı `rgb(27,39,33)`, `::after` `rgb(30,42,36)`; kaydırma/hizalama
ölçüleri aynı. 375×800: kap 332 px, taşma 692 px, yapışkan hücre iki uçta kabın içinde, `windowScrollXMax` 0.
Görüntüler `.playwright-mcp/59e-documents-{acik-1280-sonda,acik-1280-tablo,koyu-1280-sonda,koyu-375-tablo}.png`.
**Bulgu E-1 (düşük) → aynı gün KAPANDI (`1580e6e2`; plan `f150cfb3`; Workflow tur 0, 4 ajan, ≈0,31 M token,
7,8 dk):** 375 px'te yapışkan Eylemler hücresi **197 px** — 332 px'lik kabın %59'u; belge hücreleri kolonun altında
kalıyor, kaydırırken görünür matris ~135 px. Üç seçenek (`md:` eşiği · olduğu gibi · telefonda ikon düğme) arasından
kullanıcı **`md:` eşiğini** seçti: `YAPISKAN_EYLEM_SINIFI` içinde yalnız `sticky right-0 z-10` → `md:sticky md:right-0
md:z-10` (sidebar'ın `md:w-64` eşiğiyle aynı); `::after` çizgisi, `::before` hover tonu ve opak zemin eşiksiz kaldı;
th/td/tr satırları değişmedi. Bekçiler `md:sticky`/`md:right-0` + `not.toHaveClass('sticky')` ölçer (66/66).
Tarayıcı (aynı yığın): **375** → td/th `position: static`, hücre kaydırmayla 692 px hareket eder (scroll 0'da kabın
dışında, sonda içinde), `windowScrollXMax` 0, çizgi 1 px duruyor; **1280** → `position: sticky; right: 0; z-index: 10`,
taşma 59, hücre iki uçta 1246 = kap kenarı, th/td hizalı, `sayfaTasma` −9. Görüntüler
`.playwright-mcp/59e1-documents-acik-{375,1280}-sonda.png`. Build 0,8 s, lint temiz.

## §5 Kalıcı bekçiler (bu görevle eklenen/güncellenen)

- `apps/web/tests/routes/documents.test.tsx` — "birikimli liste" describe'ı (4 test): ilk render
  mount sınırı `SAYFA_BOYUTU × belge sayısı`, daha-göster artışı, filtre sıfırlaması, toplu tebligat
  sayacının sayfalamadan bağımsızlığı.
- `supabase/tests/database/34_child_documents.sql` assert 6 `hasnt_column('child_documents','is_submitted')`
  — kolonun geri sızmasını yakalar; 17/23/29/44/46 `durum` okur (`plan(55)` aynı).
- `migration-not-in-guard.test.ts` yeni migration'ı taradı — `set_child_document`in eski `not in (select …)`
  daraltması artık `not exists`.
- `supabase/perf/g59_uyum_olcum.sql` — tekrarlanabilir ölçüm betiği (pgTAP süiti dışında; `test db`
  hâlâ 112 dosya).

## §6 Kapsam dışı / kozmetik bulgular (DÜZELTİLMEDİ)

1. `20260911100000_g59_is_submitted_dusurme.sql:109` yorumu `teknik-mimari.md §322-326` diyor —
   bu bir bölüm değil SATIR aralığıdır (fail-closed guard kuralı, `teknik-mimari.md:322-326`);
   davranışı etkilemez, migration dosyaları commit sonrası düzenlenmez → kayıt.
2. `features/drivers/api.ts:157,164,170` `driver_documents.is_submitted` canlı kullanımı — G21 modeli,
   bu görevin kapsamı DIŞI (bilinçli), G60+ için "şoför belgeleri de dört duruma geçsin mi" sorusu.
3. Yol haritası Faz 4 envanteri G45 raporunun §9.5/§10.7 kapanışlarını okumamıştı — bu raporun §1
   tablosu yol haritasına işlendi.

## §7 Açık kalemler ve 🔒 kullanıcı adımları

- **Dalga C bulgularının TAMAMI KAPANDI:** C-1/C-2/C-3 Dalga D (`602313b1`), C-4 Dalga E (`64972937`,
  yapışkan Eylemler kolonu — kullanıcı kararı 2026-09-12). Tarayıcı doğrulaması aynı gün yapıldı
  (1280 açık/koyu + 375, §4 Dalga E). **E-1 KAPANDI** (`1580e6e2`, `md:` eşiği — kullanıcı
  kararı; 375'te static + tam-tablo kaydırması, 1280'de sticky tarayıcıda doğrulandı). G59'un tüm görsel tur
  bulguları kapalı; Faz 4'te kalan yalnız 4.6 G46.
- **`roster` CTE O(n²) plan riski** (§3) — `get_document_compliance` gövdesinde CTE'yi tek referansa
  indirmek ya da `materialized`/`not materialized` ipucu; 2000+ çocuk ölçeğinde gündeme gelir → yol
  haritası Faz 7/8 notu.
- **G46** — brainstorming oturumu (şablon saklama yeri · PDF üretim yeri · aidat tablosu bağı).
- 🔒 `bekleniyor` nötr-gri vurgu dengesi ürün onayı (2026-09-04'ten beri açık).
- 🔒 `dev`'e toplu push (aşama kapanışı politikası) — bugün 6 G59 commit'i + G56/G57/G58'in 27'si yerel.

## §8 Dersler

- **Devir listesi ≠ kapanış listesi.** Yol haritası, G45 raporunun §5 "Faz 2/3'e devirler" listesini
  açık iş saydı; oysa §9.5/§10.7 ve spec §12 aynı kalemlerin çoğunu "KAPANDI" işaretlemişti. Envanter
  çıkarırken bir raporun EN SON bölümü okunmalı, ilk devir listesi değil.
- **Ölçüm ön koşulunu betiğe yaz.** Aynı betik `db reset`siz 3-5 kat yavaş sayı üretti; ANALYZE'siz
  bayat istatistik planı gerçek planı değil "en kötü" planı ölçtü. Eşik kararında karamsar sayıyla
  yetinildi (yine altında), ama rapora ön koşul yazılmasa sayı yeniden üretilemez görünürdü.
- **Görsel tur kod incelemesinin yakalayamadığını yakalar.** `sr-only` taşması (C-1) ve menünün açık
  kalması (C-2) iki fazlık kod incelemesi ve 65 rota testinden geçmişti; tarayıcıda ilk 5 dakikada
  göründü. "🔒 görsel tur zorunlu" notları ertelenmemeli.
- **Tarihî yorumları geçmiş kipe alın, parantez sokmayın.** Dalga B'nin ilk KK3 senkronu
  ("KORUNUR (G59'da düşürüldü)") çelişkili okunuyordu; Opus yakaladı, Fable paragrafı yeniden yazdı.
- **grep ölçütü kendi yorum bloğunu da sayar.** Dalga E kabul ölçütü `min-w-5xl` = 1 dedi; kartın
  "birebir ekle" dediği yorum bloğu `min-w-5xl` geçiyordu → gerçek 2. Opus bunu kod kusuru değil ölçüt
  çelişkisi diye düşük bulguyla kabul etti. Sayaç ölçütü yazarken eklenen yorum metni de taranmalı ya da
  ölçüt sınıf bağlamına (`className="w-full min-w-5xl`) daraltılmalı.
- **Windows yeniden başlatması Supabase portlarını kapatabilir.** Hyper-V/WinNAT açılışta rastgele
  dinamik TCP aralığı ayırır (bugün `54239-54338`); Supabase 54321-54324 bu aralığa düşerse `supabase start`
  konteynerleri host portuna BAĞLAYAMAZ — `docker ps` port sütunu boş, tarayıcı `ERR_CONNECTION_REFUSED`,
  yeniden başlatmada `ports are not available`. Teşhis: `netsh interface ipv4 show excludedportrange
  protocol=tcp`. Çözüm yönetici yetkisi ister: `net stop winnat` → `supabase start` → `net start winnat`;
  ajan kabuğu yönetici değilse 🔒 kullanıcı adımı. Bugün
  kullanıcı yönetici kabukta `supabase start`ı `C:\Windows\System32` içinde koştu (varsayılan dizin) → CLI yanlış
  projede çalıştı (`seed.sql` bulunamadı, System32'ye `supabase/.branches` + `.temp` açtı, `snippets` için erişim
  reddi). Ders: yönetici kabuğa önce `cd "E:\Proje\Kayıt"`. `winnat` durmuş ve aralık boşalmışken yığını repo kökünden
  ajan kendisi başlattı (yönetici gerekmez), tur tamamlandı; `net start winnat` + System32 artığının silinmesi 🔒 kaldı.
