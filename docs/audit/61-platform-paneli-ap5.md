# 61 · Platform Paneli AP5 — Kapanış Raporu (G60)

**Tarih:** 2026-09-15 (kod 2026-09-14 → 2026-09-15) · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Plan:** `docs/superpowers/plans/2026-09-14-g60-platform-paneli-ap5.md` (Dalga A, A2, B1, B2, C, D, D-1, E) ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 5 ·
**Kaynak havuzu:** `docs/audit/38` §6(f) · `docs/audit/39` §6(f) · `docs/audit/43` §6-§7 + hafıza "kalan devirler" ·
**Mimari:** teknik-mimari.md §7.2p / §7.2q / §19 ·
**Yöntem:** `fable-opus-sonnet` × 6 koşu (A, A2, B1, B2, C, D-1); C tur 1'de, diğer beşi tur 0'da Opus denetiminden
geçti; her koşuda kanıtlar Opus tarafından bağımsız yeniden üretildi. Dalga D ve D-1'in doğrulaması Fable'ın Playwright
MCP ile yerel yığında koştuğu görsel turlardır (kod yazılmadı). Toplam alt-ajan maliyeti ≈ 4,12 M token / 6 koşu /
≈ 371 dk duvar saati (§3).

## §1 Özet

Havuzdaki 43 kalem bugünkü koda karşı grep ile doğrulandı: **7 bayat** (zaten kapanmış), **24 açık** (bu görevde kapandı),
**12 ürün kararı** (spec ister; plana girmedi, §5). Operatörün göreceği değişiklikler:

| Alan | Önce | Sonra |
|---|---|---|
| Destek oturumu başlatma | Başka adminin süresi dolmuş satırı cron'un 5 dk penceresinde yanlış `cakisma` veriyordu | Hedef okulun süresi dolmuş tüm açık satırları + çağıranın kendi süresi dolmuş satırı başlatma anında kapanır (D2-a′) |
| Genel Bakış talep kartı | Eski `limit 200` EF yolu; `/admin/requests` ile iki ayrı veri yolu | Arama RPC'si (`admin_search_subscription_requests`), aynı cache anahtarı; KPI etiketleri tek satır, bağlantı değerin altında |
| `/admin/support`, okul detayı | Filtre/sekme yalnız bellekte | `?durum=`, `?sekme=` URL'de; bekleyen davetler yalnız Kullanıcılar sekmesinde çekilir |
| `/admin/requests?okul=` | Geçersiz değer RPC'ye gidip `22P02` → jenerik hata | UUID değilse yok sayılır |
| Okullar / Talepler / Denetim "Daha fazla" | `keepPreviousData` penceresinde bayat imleçle istek atılabilirdi | Yeni sayfa gelene dek devre dışı |
| Mobil (375 px) | Oturumlar ×2, okul detayı ×3, Denetim Kayıtları tabloları yatay kaydırmada | `AdminTablo` + `AdminKart` kart listesi (`role="list"`); satır eylemleri kartta; uzun rozet alt satıra iner; sekme şeridi kendi içinde kayar; sayfa gövdesi kaymaz |
| Güvenlik/veri | 6 destek RPC'sinde kullanılmayan `service_role` EXECUTE; `subscription_requests` keyset taraması indekssiz | Revoke (tek çağıran EF `userClient`); `(status, created_at, id)` indeksi |
| Bekçiler | `FEATURE_KEYS`/`SUPPORT_OPEN_LIMIT` SQL kopyaları bekçisiz; yaprak modül yalnız 2 desen; bildirim zili `errorUpdatedAt` testsiz | Üçü de mutasyon kanıtlı bekçi testinde |
| Kod | `detail.tsx` 930 satır, 5 mutasyon + 4 diyalog sayfada; oturum-bitir zinciri 4 kopya, `'yok'`/`''` sentinel ikiliği | `useOkulDetayEylemleri` (449 satır) + `useDestekOturumuEylemleri`; sayfa 596 satır; `destekOturumuSelfAnahtari` tek kaynak |

## §2 Commit tablosu (13 commit, hepsi yerel `dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `096fb5b3` | docs | Plan: keşif (7 bayat / 24 açık / 12 ürün kararı), 5 dalga, D1-D9 onaylı |
| `f80a7f3d` | feat | Dalga A: migration `20260913100000` (self-heal, keyset indeksi, service_role revoke), pgTAP 109 (29 assert), pgTAP 100 totoloji, `supabase/perf/g60_audit_kapsam_olcum.sql`, `platform-sabit-sql-paritesi.test.ts` |
| `70d5679d` | docs | Plan: Dalga A kapanışı, D2-a′ kararı |
| `d02c2511` | feat | Dalga B1: talep kartı arama RPC'si, `?okul=` UUID, `?durum=`, "Daha fazla" sigortası ×3, EF UUID, Sheet a11y |
| `2e9a06c3` | docs | Plan: Dalga B1 kapanışı, deno reçetesi |
| `739ad1c4` | feat | Dalga B2: 6 tablo `AdminTablo`/`AdminKart`, `?sekme=`, davet sorgusu lazy, `TABLO_HUCRE` |
| `09f19464` | docs | Plan: Dalga B2 kapanışı |
| `ba10dc25` | refactor | Dalga C: `useOkulDetayEylemleri`, `useDestekOturumuEylemleri`, `role="list"`, yaprak/bell bekçileri, keys.ts yorumu |
| `5f58f5fe` | docs | Plan: Dalga C kapanışı (tur 1 dersi) |
| `ba34a0c5` | docs | Plan: Dalga D görsel tur, 5 bulgu |
| `e5217154` | fix | Dalga D-1: `AdminKart` `flex-wrap`, sekme şeridi `overflow-x-auto`, `Stat` action altbilgide, DEV pili `sm:`, tablo rozetleri `nowrap` |
| `a47a6664` | docs | Plan: Dalga D-1 kapanışı, yeniden tur ölçümleri |
| (bu commit) | docs | Rapor 61, teknik-mimari §7.2p/§7.2q/§19, CLAUDE.md damga, yol haritası Faz 5 KAPANDI |

## §3 Workflow koşu istatistikleri

| Koşu | Run | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|---|
| G60-A | `wf_e63793df-bcc` | 4 | 0,60 M | 28 dk | 0 | Orta bulgu: plan hatası (D2-a → a′) |
| G60-A2 | `wf_96c0a0cc-225` | 4 | 0,44 M | 43 dk | 0 | D2-a′ düzeltmesi + pgTAP S-D |
| G60-B1 | `wf_86c1630b-6c0` | 4 | 0,67 M | 210 dk | 0 | Testler 109 → 119; deno PATH'te yok |
| G60-B2 | `wf_d0b14b0d-3f5` | 4 | 0,68 M | 22 dk | 0 | Testler 86 → 93; çift-DOM `within(table)` |
| G60-C | `wf_f1a5edc6-128` | 7 | 1,21 M | 53 dk | **1** | Ret: C5 bekçi testi yanlış sebeple yeşil |
| G60-D1 | `wf_4b033b29-cc2` | 4 | 0,52 M | 14,5 dk | 0 | Opus ön keşfi 2 Stat tüketicisini kaçırdı, Sonnet buldu |
| **Toplam** | 6 koşu | 27 | **≈ 4,12 M** | **≈ 371 dk** | | |

**Kapılar (Fable, kapanış):** `tsc --noEmit` 0 · `npm run lint` temiz · `npm run build` temiz · `npx -y deno@2 check
supabase/functions/platform-admin/index.ts` 0 · pgTAP `supabase test db` 114 dosya / 5514 assert PASS (G60-A2, Opus) ·
vitest tam paket: bkz. §7 · `check:bundle`: bkz. §7.

## §4 Görsel tur (Dalga D + D-1 yeniden turu; Fable, Playwright MCP, yerel yığın)

**Ortam reçetesi:** `npm run dev` (5173) + yerel Supabase (`db reset` → `update profiles set is_platform_admin=true`
demo-mudur) + `npx -y supabase@2.116.0 functions serve` (Genel Bakış `dashboard_stats` EF'den; EF kapalıysa "yüklenemedi";
`manage-mfa` kapalıysa kurtarma kodları 503 → "Yine de devam et"). `/admin/login` → gömülü MFA sihirbazı: secret input'tan
okunur, RFC 6238 kodu scratchpad betiğiyle üretilir (pencere < 5 sn ise sonraki pencere beklenir). Fikstür SQL: 1-2 talep,
1 destek kaydı, 1 geçmiş + 1 aktif oturum (`support_sessions_karar` CHECK: `approved` için karar tarihi/kişisi zorunlu →
`write_decision null`), 1 davet, 2-3 audit satırı. Tur sonunda `db reset`. Playwright ekran görüntüsü yalnız
`.playwright-mcp/` (gitignore) altına yazılabilir.

| Bulgu | Ciddiyet | Ölçüm (önce) | Düzeltme (`e5217154`) | Ölçüm (sonra) |
|---|---|---|---|---|
| D-1 KPI etiketleri 1440'ta 2-3 satır | düşük | "Yanıt Bekleyen Destek" 3 satır | `Stat` `action` yuvası kart altbilgisine (`mt-2 flex justify-end`) | 1 satır, bağlantı değerin altında |
| D-2 DEV pili 375'te header taşması | düşük (yalnız DEV) | `header.scrollWidth` 377 > 366 | `hidden sm:inline-flex` | 366 = 366 |
| D-3 `AdminKart` uzun rozet başlığı eziyor | orta | başlık 23 px, link sağ 135 > rozet sol 101 | başlık satırı `flex-wrap` | rozet alt satırda, başlık 115 px |
| D-4 okul detayı sekme şeridi taşması | orta | sayfa `scrollWidth` 407 | `TabsList` `overflow-x-auto` sarmalı | sayfa 366; şerit `scrollW` 383 / `clientW` 318 |
| D-5 tablo rozeti kırılması 1280 | düşük | "Salt-/okuma" 2 satır | tablo hücrelerine `whitespace-nowrap` | 1 satır |

Doğrulanan diğer davranışlar: `/admin/support?durum=acik` → sekme + liste, tıklama `?durum=closed` · `/admin/requests?okul=bozuk`
yok sayıldı · `?sekme=personel|abonelik` URL ↔ sekme · 375'te üç ekranda `role="list"` kart listeleri, Kapat / Şifre sıfırlama /
Daveti yenile kartta · koyu tema 1280/375 tutarlı · `/fees` ve `/ozet/ogretmen` Stat yerleşimi tutarlı · konsolda uygulama
hatası yok. Görüntüler: `.playwright-mcp/g60-*.png`, `g60d1-*.png` (scratchpad kopyası).

## §5 Kapsam dışı devirler

**Ürün kararı isteyen 12 kalem (spec ile açılır; plan §"Kapsam dışı"):** plan ekleme/silme/yayından kaldırma · panelden okul
açma · global duyuru/bakım modu · liste dışa aktarma (xlsx altyapısı hazır) · toplu seçim · `ai_daily_limit` + proaktif kota
uyarısı + "kaç okulu etkiler" · 2 saat oturum tavanında soğuma · denetimde aktör filtresi/gruplama/dışa aktarma · trend/kohort/
Sentry oranı · okul tarafında geçmiş destek oturumu görünürlüğü · Sistem kartı ayrı ekran + okul listesi seçimli sıralama ·
guardian/teacher yollarının org-askı kilidine genişletilmesi (paket L).

**Faz 7 (G62) adayları:** `useImlecliListe` ortak hook'u (3 ekranın imleç şekli farklı) · `use-locations` mock fabrikası
`activeLocationStorageKey` (39 test dosyası, latent) · `admin-org-detail.test.tsx` mobil-kart seçicisi `.md:hidden`
(diğer üç test `getByRole('list')`'e geçti; bu dosya C'nin davranış-nötrlük tanığı olduğu için dokunulmadı) ·
`AdminTablo` çift-DOM ölçek notu (150-200 satırda satır başına iki Radix menü).

**Düşük nitler (kod, bilinçli bırakıldı):** `apps/web/src/components/ui/stat.tsx` yorumunda plan dosya adı `platform-panel`
(doğrusu `platform-paneli`) · showcase Stat demosu dosya konvansiyonu gereği literal metin · `group3a.test.tsx` fikstüründe
ham `<button>` (ürün ekranı değil) · `detail.tsx`'te HEAD'den gelen iki `?? ''` (orgId/sekmeParam — kimlik sentinel'i
değil).

**D1 ölçüt tablosu (belgeleyerek kapatıldı — teknik-mimari §7.2q):** Genel Bakış "Aktif Abonelik" = `status='active'
and current_period_end > now()` (gelir sorusu) · Kullanım sekmesi `plan_var` = `status in ('trialing','active')` (kota
sorusu) · Özet sekmesi `eslesenPlan` = plan KAYDI eşleşti (plan kartı sorusu). Üç ölçüt üç farklı soruya cevap verir;
birleştirme trial okulun Özet'te limit göstermesini değiştirirdi (görünür ürün davranışı) — bu turda gerekçe yok.

## §6 Dersler

1. **Plan kartı "değiştir" derken "ekle" demeliydi.** D2(a) kapatma döngüsünü admin eksenini org eksenine ÇEVİRDİ; kendi
   süresi dolmuş satırı başka okulda olan operatör yanıltıcı `cakisma` alacaktı. Opus kabul verirken ampirik orta bulgu
   yazdı; kabul ölçütü değiştiği için kullanıcı onayı yeniden alındı (D2-a′). Kural işledi.
2. **Bekçi testinin kabul ölçütü mutasyon kanıtı olmalı.** C5 bell testi yeşildi ama `errorUpdatedAt` bağımlılığı
   silinince de yeşil kalıyordu (react-query hiç başarılı olmamış sorguda `isError`ı salındırır). Ölçüt "bağımlılık
   çıkarılınca kırmızı" dediği için Opus yakaladı; düzeltme ilk poll başarılı + `vi.useFakeTimers`.
3. **Küresel grep ölçütü yazma.** `?? ''` / `?? 'yok'` depo geneli kalıplar; "= 1" ölçütü yapısal olarak karşılanamazdı.
   Ölçüt dar dizinle yazılır.
4. **Opus ön keşfi eksik olabilir; Sonnet raporu doğrulama kaynağıdır.** Stat `action` tüketicileri 3 değil 6'ydı
   (`/fees`, öğretmen özet); Sonnet-A kendisi buldu, yeniden tur o ekranları da kapsadı.
5. **Workflow çalışma dizini.** Bash `cd apps/web` kalıcıdır; Workflow o dizinde başlarsa göreli yollar kayar — koşu
   kökten yeniden başlatıldı. Kural: Workflow öncesi `cd` repo köküne.
6. **Yerel araçlar:** `deno` PATH'te yok → `npx -y deno@2 check <ef>` kurulumsuz; Genel Bakış EF'ye bağlı → tur öncesi
   `functions serve`; MFA kurtarma kodları da o zaman üretilir (onay diyaloğu "Kaydettim").
7. **Fikstür CHECK'leri:** `support_sessions_sure` (≤ 2 saat), `support_sessions_karar` (`approved` ⇒ karar meta),
   `has_index` repoda yasak (`pg_indexes`), `admin_list_audit` kapsamı `tumu`.
8. **Çift-DOM testleri:** `AdminTablo` kart+tablo aynı anda DOM'da; mevcut assert'ler yalnız `within(table)` ile
   kapsamlanır, kart konteyneri `getByRole('list', {name})` ile bulunur.

## §7 Kapanış kapısı (Fable, 2026-09-15)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` | 0 |
| `npm run lint` | temiz |
| `npm run build` | temiz (`index-*.js` 321,43 kB / gzip 100,81 kB) |
| `npx vitest run` (tam paket) | 299 dosya / 5710 test PASS |
| `npm run check:bundle` | 243,97 KB / 260 KB bütçe (BAŞARILI) |
| `npx -y supabase@2.116.0 test db` | 114 dosya / 5514 assert PASS (G60-A2, Opus yeniden üretti) |
| `npx -y deno@2 check supabase/functions/platform-admin/index.ts` | 0 |
| Anti-pattern grep (ham hex · `dark:` · ham `<button|<input` · `not in (select` · `service_role` istemcide) | 0 (Opus her koşuda) |
| Migration damga sırası | `20260913100000` > `20260912120000` (yeni en büyük) |
