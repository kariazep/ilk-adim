# G71 — Eğilimler + Sistem Ekranları (Paket 3) — Tasarım

**Tarih:** 2026-09-20 · **Yol haritası:** rapor 43 §6 "trend/kohort · Sentry-hata oranı · toplam kullanıcı/çocuk/depolama" + §7 "Sistem
kartının ayrı ekrana taşınması" → rapor 61 §5 / 62 §5 / 71 §5 "Paket 3 (ayrı brainstorm)" · **Üst belgeler:** `docs/audit/71-platform-
sertlestirme-crud.md` §5, `docs/superpowers/plans/2026-09-14-g60-platform-paneli-ap5.md` "Kapsam dışı" tablosu, `teknik-mimari.md` §7.2q/§7.2t
(platform paneli), §4.6 grant modeli, §8.8 (health EF, Sentry ince sarmalayıcı), §7.2z (G70 — doğrudan DEFINER RPC kuralı).
**Kullanıcı kararları (brainstorm, 2026-09-20):** kapsam **Paket 3 = G71**, 8.3 kod tarafı = G72, 8.7 CommandK okul tarafı = G73 (ayrı
spec'ler) · K1 trend/kohort **ayrı `/admin/trends` ekranı** · K2 **3 seri, aylık, 6/12 ay** (yeni okul · kohort dönüşümü · ay sonu aktif ücretli) ·
K3 `/admin/system` **4 bölüm** (sağlık · zamanlanmış işler · hacim · oran-sınırı yoğunluğu) · K4 Sentry **şimdi yok**, token gelince ayrı iş ·
K5 `/admin/system` **60 s otomatik yenileme** (Yenile düğmesi yok) · seri 3 "yaklaşık" notuyla onaylandı.
Numaralar: G71 · rapor `docs/audit/72` · migration `20260921100000_g71_egilim_sistem.sql` (son damga `20260920100000`) · pgTAP
`119_g71_egilim_sistem.sql`.

## 0. Keşif (Fable, koda karşı grep — 2026-09-20)

| Kalem | Bugün | Kaynak |
|---|---|---|
| Dönüşüm | `admin_dashboard_stats()` → `donusum.{deneme_baslatan, ucretliye_gecen}` **all-time** (`plan_code = 'trial'` / `<> 'trial'` distinct org sayısı); `yeni_okul_30g`. EF `platform-admin` `dashboard_stats` eylemi alan alan eşler. Ekran: Genel Bakış "Büyüme" kartı (`routes/admin/index.tsx:305-320`, `M.buyume.donusumDegeri`). | `20260901170000_g43_p4_destek_olcut.sql:14-70`, `functions/platform-admin/index.ts:276-300`, `features/platform-admin/api/dashboard.ts` |
| Sistem kartı | `SistemKarti` (`components/sistem-karti.tsx`, 63 satır): `fetchHealth` çıplak `fetch` (`/functions/v1/health`, `apikey` başlığı), 60 s poll, `{ok, sha, ts}`; `VITE_DEPLOY_SHA` ≠ health.sha → "bayat sekme" uyarısı; sorgu hatası GÖRÜNÜR ("Erişilemiyor"). Genel Bakış sağ sütun 3. kart (`index.tsx:267`). | `features/platform-admin/components/sistem-karti.tsx`, `api/health.ts` |
| Abonelik şeması | `subscriptions(id, organization_id, plan_code → plans, status trialing/active/past_due/cancelled, current_period_end, seats, note, created_at, updated_at, feature_overrides)`; org başına tek canlı satır (partial unique). **Abonelik geçmişi tablosu YOK** — ay sonu "aktif" durumu yalnız yaklaşık kurulabilir. `organizations(created_at, status active/suspended/cancelled)`. | `20260727214711_platform.sql:76-88` |
| pg_cron işleri | 7 iş: `mark-overdue-invoices` `30 0 * * *` · `cleanup-idempotency-keys` `0 1` · `cleanup-rate-limits` `15 1` · `scan-attendance-alerts` `45 1` · `purge-departed-children` `0 2` · `purge-audit-log` `15 2` · `anonimize-lottery-applications` `30 3` (UTC; İstanbul +3). Migration'lar `cron.job`'u `postgres` olarak okur (DO blokları). `cron.job_run_details` bugün hiçbir yerde okunmuyor. | `20260801110000:372`, `20260803100000:205-206`, `20260804110000:335`, `20260816110000:275`, `20260820110000:242`, `20260822130000:355` |
| Oran-sınırı | `rate_limits(key, window_start, count)` — anahtar `aile:kimlik` (`assistant:{org}`, `health:{ip}`, `prereg:{ip}`, `mfa_verify:{uid}`, `export:{…}`, `import-children-deneme:{org}` …); `count` SAYILAN istek, limit satırda tutulmaz → engelleme sayısı türetilemez. `cleanup_rate_limits` **48 saatten** eski pencereleri siler → 7 günlük pencere anlamsız. RLS açık, policy yok. | `20260803100000_saglamlastirma.sql:136-181` |
| Depolama | 8 bucket (`bulletin-photos`, `child-photos`, `class-media`, `documents`, `org-logos`, `payment-receipts`, `report-photos`, `support-attachments`); boyut `storage.objects.metadata->>'size'`. pgTAP'ta `storage.objects` fikstürü emsali var (`28_media_items.sql:223`). | migrations, `supabase/tests/database/28_media_items.sql` |
| Kullanıcı/çocuk | `profiles` (auth.users 1:1), `children(status active/on_leave/graduated/left, deleted_at)`, `organization_members(role, status)`. | `20260727214711_platform.sql`, `20260727221226_domain_core.sql:53-58` |
| Nav / rotalar | `admin-nav-items.ts` `NAV_GRUPLARI`: İş (Genel Bakış, Talepler, Destek) · başlıksız (Okullar) · Sistem (Paketler, Duyurular, Oturumlar, Denetim Kayıtları). Router `routes/router.tsx:632-642` `/admin/*` düz yollar, `suspended(lazy)`. ⌘K diyaloğu `NAV_GRUPLARI` düz listesini sayfa araması olarak kullanır (`okul-arama-dialog.tsx`; test `tests/features/okul-arama-dialog.test.tsx`). | `components/layout/admin-nav-items.ts:44-62`, `routes/router.tsx:160-201, 632-642` |
| İstemci kalıpları | Doğrudan `supabase.rpc` + `throw new Error(error.message)` → `mapPlatformAdminError` (`api/plans.ts:89-109`, G70). `platformAdminKeys` kökü `veri()`; `health()` ayrı. `YetkisizTamSayfa({baslik})`, `AdminTablo({kolonlar, children, kartlar, etiket})`, `Stat({label, value, hint, tone, action})`, `EmptyState`, `Skeleton`. Bayt biçimleyici YOK (`lib/` listesi). | `features/platform-admin/api/keys.ts:74-145`, `components/admin-tablo.tsx:29-34`, `components/ui/stat.tsx:18-26` |
| e2e | Platform yetkilisi hesabı yalnız `destekOturumuEkle` içinde (auth admin API ile kullanıcı + `profiles.is_platform_admin` service-role PATCH, `protect_platform_admin_flag` notu) yaratılıyor; bağımsız yardımcı YOK. Giriş `uiGirisYap` (`helpers/giris.ts`). | `e2e/helpers/kurulum.ts:1019-1080`, `e2e/destek-gecmis-aski.spec.ts` |
| Sentry | FE sarmalayıcı DSN yoksa no-op; Edge sarmalayıcı ham envelope; DSN/`SENTRY_AUTH_TOKEN` 🔒 hesap açılmadı. Sentry okuma API'si hiçbir yerde. | `apps/web/src/lib/sentry.ts`, `functions/_shared/sentry.ts`, teknik-mimari §8.8 |

## 1. Kararlar

- **K0 Mimari:** iki yeni ekran + iki yeni **doğrudan DEFINER RPC** (G70 K0 kuralı; `platform-admin` EF'e dokunulmaz). RPC kapısı yalnız
  `is_platform_admin` (`admin_dashboard_stats` kalıbı; **aal2 gerekmez** — salt okuma, PII yok). G40 üçlü revoke + `grant execute … to
  authenticated`. Audit satırı YOK (G43 "panel okuma RPC'leri audit üretmez" duruşu; kişisel veri taşımıyor).
- **K1 `/admin/trends`:** nav İş grubunun 4. öğesi ("Eğilimler", ikon `TrendingUp`). Genel Bakış Büyüme kartındaki all-time Dönüşüm satırı
  KALIR, altına "Eğilimler" bağlantısı gelir. Pencere `?ay=6|12` (varsayılan 12; geçersiz değer 12'ye düşer).
- **K2 Seriler (aylık, İstanbul saatiyle `date_trunc('month')`, içinde bulunulan ay DAHİL ve kısmi):**
  1. **Yeni okul** — `organizations.created_at` o ayda (durumdan bağımsız; silinen okul sayılmaz — sert silme).
  2. **Kohort dönüşümü** — o ay kurulan okullardan `plan_code <> 'trial'` aboneliği (herhangi bir zamanda, herhangi durumda) OLANLAR / o ay
     kurulanlar (`kohort_ucretli / yeni_okul`, ekranda "3/5 · %60"; `yeni_okul = 0` → "—").
  3. **Ay sonu aktif ücretli** — `ay_sonu = least(ay_bas + 1 ay, now())`; `plan_code <> 'trial' and created_at < ay_sonu and
     current_period_end >= ay_sonu and (status <> 'cancelled' or updated_at >= ay_sonu)`, distinct org. **Yaklaşıktır** (abonelik geçmişi
     yok: sonradan uzatılan/iptal edilen satırlar geçmiş ayları kaydırabilir) — kart altında kalıcı caption.
- **K3 `/admin/system`:** nav Sistem grubunun SON öğesi ("Sistem", ikon `Activity`). 4 Card: (a) Sağlık — mevcut `SistemKarti` AYNEN buraya
  taşınır (bileşen değişmez, mount yeri değişir); (b) Zamanlanmış işler — 7 satır; (c) Hacim — 4 Stat (okul · kullanıcı · çocuk · toplam
  depolama) + bucket listesi; (d) Oran-sınırı yoğunluğu — aile başına **son 24 s / son 48 s** sayılan istek (saklama 48 s; caption: "sayılan
  istek, engelleme sayısı değil"). Genel Bakış sağ sütundaki Sistem kartının YERİNE küçük `SistemOzeti` (aynı `health` sorgusu → rozet +
  "Ayrıntılar" bağlantısı `/admin/system`).
- **K4 Sentry:** bölüm/EF/anahtar AÇILMAZ. Token geldiğinde ayrı küçük G (spec §6).
- **K5 Yenileme:** `/admin/system` iki sorgusu (`health`, `system`) `refetchInterval: 60_000`; `/admin/trends` `staleTime: 5 dk`, poll yok.
  Kök `veri()` invalidate'i `system`/`trends` anahtarlarını kapsar.
- **K6 Zamanlanmış iş etiketleri:** `messages.ts`'te `sistem.cronIsleri: Record<string, {ad: string; zaman: string}>` (7 iş, İstanbul saatiyle
  "Her gün 03:30"); eşleşmeyen `jobname` ham ad + ham `schedule` ile gösterilir (yeni iş eklendiğinde ekran kırılmaz, bekçi uyarır — §4).

## 2. Sunucu — `20260921100000_g71_egilim_sistem.sql`

Başta rollback yorumu: `drop function if exists public.admin_trend_series(int); drop function if exists public.admin_system_overview();`.

### 2.1 `admin_trend_series(p_ay int default 12) returns jsonb`

`security definer`, `set search_path = public, pg_temp`, `stable`. Kapılar: `is_platform_admin` değilse `raise exception 'yetkisiz'`; `p_ay not in
(6, 12)` → `'gecersiz_girdi'`. Gövde: `generate_series` ile `p_ay` ay (`ay_bas = date_trunc('month', timezone('Europe/Istanbul', now())) -
(p_ay - 1) * interval '1 month' …`); her ay için K2'deki üç sayı; dönüş **artan tarih sıralı** jsonb dizisi:

```json
[{"ay": "2025-10", "yeni_okul": 2, "kohort_ucretli": 1, "aktif_ucretli": 3}, …]
```

`ay` metni `to_char(ay_bas, 'YYYY-MM')`; İstanbul ay sınırları `timezone('Europe/Istanbul', …)` ile hesaplanır (Aşama 13 İstanbul-fikstür
dersi). `not in (select …)` YASAK (bekçi `migration-not-in-guard`).

### 2.2 `admin_system_overview() returns jsonb`

`security definer`, `set search_path = public, pg_temp`, `stable`. Kapı: `is_platform_admin`. Dönüş:

```json
{
  "cron":  [{"jobname": "mark-overdue-invoices", "schedule": "30 0 * * *", "active": true,
             "son_kosu": {"start_time": "…", "end_time": "…", "status": "succeeded", "return_message": "…"}}, …],
  "hacim": {"okul": 12, "kullanici": 140, "cocuk": 620, "toplam_bayt": 123456789,
            "depolama": [{"bucket": "child-photos", "adet": 400, "bayt": 90000000}, …]},
  "oran":  [{"aile": "health", "istek_24s": 1200, "istek_48s": 2300}, …]
}
```

- `cron`: `cron.job j left join lateral (select … from cron.job_run_details d where d.jobid = j.jobid order by d.start_time desc limit 1) r
  on true`, `order by j.jobname`; `son_kosu` hiç koşmadıysa `null`; `return_message` `left(…, 200)`. `cron.job_run_details` erişimi
  DEFINER sahibi `postgres` ile (Supabase `postgres` rolüne `cron` şeması açık — yerel `db reset` + pgTAP ilk kanıt; kapalı çıkarsa Dalga A
  yükseltilir, geri düşüş: yalnız `cron.job`).
- `hacim`: `count(*) organizations` · `count(*) profiles` · `count(*) children where deleted_at is null` · `storage.objects` `group by
  bucket_id` (`sum(coalesce((metadata->>'size')::bigint, 0))`, `count(*)`), `order by bucket_id`; `toplam_bayt` bucket toplamı.
- `oran`: `split_part(key, ':', 1) as aile`, `sum(count) filter (where window_start >= now() - interval '24 hours')`, `sum(count)` (tümü —
  saklama zaten 48 s), `group by aile order by istek_48s desc limit 20`.

### 2.3 Bekçiler

Üçlü revoke ×2 + `grant execute … to authenticated` ×2 (`95_g40_grant_paritesi` otomatik ölçer). Katalog değişmez (audit yok).

## 3. İstemci

### 3.1 API (`features/platform-admin/api/`)

- `trends.ts`: `interface TrendAyi {ay: string; yeniOkul: number; kohortUcretli: number; aktifUcretli: number}`, `type TrendPencere = 6 | 12`,
  `fetchAdminTrendSeries(ay: TrendPencere): Promise<TrendAyi[]>` — `supabase.rpc('admin_trend_series', {p_ay})`, snake→camel eşleme,
  hata `throw new Error(error.message)`.
- `system.ts`: `interface CronIsi {jobname; schedule; active; sonKosu: {startTime; endTime; status; returnMessage} | null}`, `interface
  DepolamaSatiri {bucket; adet; bayt}`, `interface OranAilesi {aile; istek24s; istek48s}`, `interface SystemOverview {cron: CronIsi[]; hacim:
  {okul; kullanici; cocuk; toplamBayt; depolama: DepolamaSatiri[]}; oran: OranAilesi[]}`, `fetchAdminSystemOverview()`.
- `keys.ts`: `trends: (ay: TrendPencere) => ['platform-admin','veri','trends', ay]`, `system: () => ['platform-admin','veri','system']`.
- `api.ts` iki `export *` satırı. `bayt.ts`: `formatBayt(bayt: number): string` (`tr-TR`, B/KB/MB/GB, 1 ondalık, 1024 tabanı).

### 3.2 Rotalar

- `routes/admin/trends.tsx` (`/admin/trends`): `PageHeader` (başlık "Eğilimler", açıklama) + pencere `Select` (6 ay / 12 ay, `useSearchParams`
  `?ay=`; `/admin/audit` URL-senkron kalıbı). Üç `EgilimSerisiKarti`: (1) Yeni okul (`yeniOkul`, çubuk = değer / seri maks.), (2) Kohort
  dönüşümü (`kohortUcretli/yeniOkul`, çubuk = yüzde; `yeniOkul = 0` → "—" ve çubuk yok), (3) Ay sonu aktif ücretli (+ kalıcı caption
  "yaklaşık"). Ay etiketi `Intl.DateTimeFormat('tr-TR', {month: 'short', year: 'numeric'})` ("Eyl 2026"). 4 durum: Skeleton · tüm değerler
  0 → `EmptyState` "Henüz veri yok" · hata → mesaj + "Tekrar dene" · `yetkisiz` → `YetkisizTamSayfa`.
- `routes/admin/system.tsx` (`/admin/system`): `PageHeader` "Sistem" + 4 Card, `md:` 2 sütun. (a) `<SistemKarti />` aynen. (b)
  `CronIsleriKarti`: `AdminTablo` (kolonlar: İş · Zamanlama · Son koşu · Durum · Mesaj; md-altı kart), Badge `success` "Başarılı" /
  `danger` "Hatalı" / `neutral` "Henüz koşmadı"; `active=false` → `warning` "Devre dışı"; K6 etiketleri. (c) `HacimKarti`: 4 `Stat` + bucket
  listesi (`formatBayt`). (d) `OranSiniriKarti`: `AdminTablo` (Aile · 24 s · 48 s) + caption; boş → "Son 48 saatte kayıt yok". Sorgu hatası
  her kartta GÖRÜNÜR (sessiz hata yok — Sistem kartı ilkesi); `yetkisiz` → sayfa `YetkisizTamSayfa`.
- `router.tsx`: iki `lazy` + iki yol (`/admin/trends`, `/admin/system`), mevcut kalıp.
- Genel Bakış (`routes/admin/index.tsx`): `<SistemKarti />` → `<SistemOzeti />` (`components/sistem-ozeti.tsx`: aynı `platformAdminKeys.health()`
  sorgusu — react-query dedup — rozet Çalışıyor/Sorun var/Erişilemiyor + `Link` "Ayrıntılar" → `/admin/system`); Büyüme kartına Dönüşüm
  satırının altında `Link` "Eğilimler" → `/admin/trends`.
- `admin-nav-items.ts`: İş grubuna 4. öğe `{to: '/admin/trends', label: kabuk.egilimler, icon: TrendingUp}`; Sistem grubuna son öğe `{to:
  '/admin/system', label: kabuk.sistem, icon: Activity}`.

### 3.3 Metinler (`features/platform-admin/messages.ts` — tek kaynak; gömülü metin YASAK)

`kabuk.egilimler` "Eğilimler" · `kabuk.sistem` "Sistem" · `dashboard.buyume.egilimlerBaglanti` · `dashboard.sistemOzeti.ayrintilar` ·
`egilimler.{baslik, aciklama, pencere6, pencere12, yeniOkul, kohort, kohortDegeri(n, N, yuzde), kohortYok, aktifUcretli, yaklasikNotu, bos,
hata, tekrarDene}` · `sistem.{baslik, aciklama, cron: {baslik, kolonIs, kolonZamanlama, kolonSonKosu, kolonDurum, kolonMesaj, basarili,
hatali, henuzKosmadi, devreDisi}, cronIsleri: {…7 iş…}, hacim: {baslik, okul, kullanici, cocuk, depolama, bucketBaslik}, oran: {baslik,
kolonAile, kolon24s, kolon48s, caption, bos}}`. Kullanıcı hedefi teknik değil ama bu ekran operatöre ait; yine de terimler Türkçe ("bucket" →
"depolama alanı").

## 4. Testler

- **pgTAP `119_g71_egilim_sistem.sql`:** fikstür: 3 okul (ikisi geçen ay — biri `trial` + `active` ücretli abonelik, biri yalnız `trial`; biri
  bu ay), `rate_limits` 3 satır (`health:1`, `health:2` 30 saat önce, `prereg:1`), `storage.objects` 2 satır (`metadata` `{"size": 1000}` /
  `{"size": 2000}`, iki bucket). Assert'ler: platform admin değil → `yetkisiz` (`throws_ok`) ×2 · `p_ay = 5` → `gecersiz_girdi` · 12 ve 6
  eleman · geçen ay `yeni_okul = 2, kohort_ucretli = 1` · bu ay `yeni_okul = 1, kohort_ucretli = 0` · `aktif_ucretli` bu ay `= 1` · `cron` dizisi
  7 `jobname`'i içerir (`@>`) · `hacim.okul/cocuk` fikstürle tutarlı (≥) · depolama bucket toplamı 1000/2000, `toplam_bayt = 3000` ·
  `oran`: `health` `istek_24s = 1, istek_48s = 2`, `prereg` `1/1` · `stable` + `security definer` + `search_path` (`93/95` kalıbı). Dosyanın başında
  `set local role` geçişleri, `is_platform_admin` fikstürü `109_g60`/`118_g70` kalıbıyla.
- **vitest:** `tests/routes/admin-trends.test.tsx` (4 durum, `?ay=6` → 6 satır, kohort "1/2 · %50", `yeniOkul = 0` → "—", "yaklaşık" caption) ·
  `tests/routes/admin-system.test.tsx` (4 durum, 7 cron satırı + K6 etiket, bilinmeyen jobname ham, `henuzKosmadi`/`devreDisi`, `formatBayt`,
  oran caption, `refetchInterval` 60 000 iki sorguda — `vi.useFakeTimers` ya da queryOptions incelemesi) · `admin-dashboard.test.tsx` güncelleme
  (`SistemOzeti` rozet + Ayrıntılar bağlantısı, Eğilimler bağlantısı) · `tests/features/platform-admin/bayt.test.ts` · **yeni bekçi**
  `tests/cron-etiket-paritesi.test.ts`: `supabase/migrations/**` içindeki her `cron.schedule('<ad>'` için `sistem.cronIsleri` anahtarı ZORUNLU
  (ve tersi) · `okul-arama-dialog.test.tsx` sayfa sayısı sabitliyse +2 · otomatik: `kart-basligi-paritesi` (her `CardTitle` `font-display`),
  `design-guard`, `h1-parite-guard`, `nav-items-ozet`.
- **e2e `apps/web/e2e/platform-sistem-egilim.spec.ts`:** `kurulum.ts`'e `platformYetkilisiKur()` yardımcısı (yalnız EKLEME: `destekOturumuEkle`
  içindeki kullanıcı + bayrak adımları bu yardımcıya taşınır, `destekOturumuEkle` onu çağırır — davranış aynı, `destek-gecmis-aski` yeşil kalır).
  Akış: `yeniOkulKur` → platform yetkilisi girişi `/admin/login` → `/admin/system`: 4 kart başlığı görünür, cron tablosunda 7 satır, Sağlık rozeti
  Çalışıyor → `/admin/trends`: 12 satır, `?ay=6` → 6 satır, içinde bulunulan ay `yeniOkul ≥ 1`. 3 ardışık koşu yeşil (Sonnet kanıtı) + Fable teyidi.
- **Görsel tur (Fable, Playwright MCP):** `/admin/trends` + `/admin/system` + Genel Bakış, 1280 / 375, açık / koyu; kusurlar D-1'e.

## 5. Güvenlik ve KVKK

Kişisel veri yok (toplam sayılar, bucket adları, cron mesajları, oran aileleri). `rate_limits` anahtarının kimlik kısmı (`ip`/`uid`) RPC'den
ÇIKMAZ (`split_part` yalnız aile). `cron.job_run_details.return_message` hata metni taşıyabilir — 200 karakter, yalnız platform admin. RLS
değişmez; `rate_limits`/`storage.objects`/`cron.*` doğrudan istemciye açılmaz (DEFINER içinden okunur).

## 6. Kapsam dışı / bilinçli sınırlar

- Sentry hata oranı (K4) — token/DSN 🔒; ayrı G: `platform-admin` EF'e `sentry_stats` eylemi + 5. Card.
- Grafik kütüphanesi yok (rapor 43 kararı korunur); haftalık pencere yok; MRR trendi yok; okul başına depolama ilk-10 yok; CSV/Excel dışa
  aktarma yok; cron işlerini panelden tetikleme/durdurma yok; Sistem sayfasında Yenile düğmesi yok (K5).
- Seri 3 yaklaşıklığı bilinçli (abonelik geçmişi tablosu açılmaz).

## 7. Uygulama sırası (writing-plans için öneri)

Dalga A (Sonnet-A: migration + pgTAP 119; Sonnet-B: `api/trends.ts`, `api/system.ts`, `keys.ts`, `api.ts`, `bayt.ts` + testleri, `messages.ts`
metinleri, `cron-etiket-paritesi` bekçisi) → Dalga B (Sonnet-A: `routes/admin/trends.tsx` + `egilim-serisi-karti.tsx` + test; Sonnet-B:
`routes/admin/system.tsx` + `cron-isleri-karti.tsx`/`hacim-karti.tsx`/`oran-siniri-karti.tsx` + `sistem-ozeti.tsx` + `index.tsx` + nav + router +
testler) → Dalga C (e2e + `platformYetkilisiKur` + görsel tur ön düzeltmeleri) → Dalga D (Fable: görsel tur; docs — teknik-mimari §7.2aa,
§10 rota tablosu 23i/23j, §19; CLAUDE.md damga; yol haritası; rapor 72; hafıza).
