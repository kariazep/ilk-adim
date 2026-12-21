# 72 · Eğilimler + Sistem Durumu Ekranları — Kapanış Raporu (G71, Paket 3)

**Tarih:** 2026-09-21 · **Dal:** `dev` (yerel; push toplu-push politikasına tabi) ·
**Spec:** `docs/superpowers/specs/2026-09-20-g71-egilim-sistem-ekranlari-design.md` ·
**Plan:** `docs/superpowers/plans/2026-09-20-g71-egilim-sistem-ekranlari.md` (Dalga A, B, C, D-1, D; Rev. 1: nav öğesi "Sistem Durumu") ·
**Üst belge:** rapor 43 §6/§7 → 61 §5 → 62 §5 → 71 §5 "Paket 3 (ayrı brainstorm)" ·
**Mimari:** teknik-mimari.md §7.2aa (YENİ) / §11.1 23i-23j / §19 ·
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A tur 0; B tur 1; C tur 0; D-1 tur 0). Toplam alt-ajan maliyeti ≈ 2,45 M token / 18 ajan / ≈ 97 dk (§3).
Kullanıcı kararları: kapsam üçlüsü G71/G72/G73 · K1 ayrı `/admin/trends` · K2 3 seri aylık 6/12 ay · K3 `/admin/system` 4 bölüm · K4 Sentry
token gelince ayrı iş · K5 60 s otomatik yenileme.

## §1 Özet

Platform yetkilisi iki yeni salt-okuma ekrana kavuştu: **Eğilimler** (`/admin/trends`, aya göre yeni okul / kohort dönüşümü / ay sonu aktif
ücretli abonelik, 6 ya da 12 ay penceresi) ve **Sistem Durumu** (`/admin/system`: sağlık kartı, 9 pg_cron işinin son koşusu, hacim + depolama
alanı kırılımı, oran-sınırı yoğunluğu 24/48 s; 60 s otomatik yenileme). Genel Bakış'ta Sistem kartı küçük özete indi (rozet + "Sistem
ayrıntıları"), Büyüme kartı "Eğilimleri gör" bağlantısı aldı. İki DEFINER RPC, tek migration, EF'e dokunulmadı; grafik kütüphanesi yok.

| # | Kalem | Sonuç |
|---|---|---|
| A | SQL + API | `20260921100000`: `admin_trend_series(p_ay 6\|12)` (İstanbul ay sınırları; seri 3 yaklaşık) · `admin_system_overview()` (`cron.job` + `job_run_details`, `storage.objects` metadata size, `rate_limits` aile yoğunluğu) · pgTAP 119 (42) · `api/trends.ts`, `api/system.ts`, `keys.trends/system`, `formatBayt` · sözlük `egilimler`/`sistemEkrani` · **cron-etiket-paritesi bekçisi** (gerçek küme 9 iş — plan 7 demişti) |
| B | Ekranlar | `EgilimSerisiKarti` token çubuklar · `/admin/trends` Select `?ay=` + 4 durum · `/admin/system` `SistemKarti` aynen + `CronIsleriKarti` (9 etiket, ham schedule, 4 rozet) + `HacimKarti` + `OranSiniriKarti` · `SistemOzeti` + Eğilimler bağlantısı · nav +2, router +2 · `admin-shell` nav bekçisi 8 → 10 |
| C | e2e + pgTAP | `platform-sistem-egilim.spec.ts` (`/admin/login` + **zorunlu TOTP kurulumu** + iki ekran) · `kurulum.ts` `platformYetkilisiKur` · 119 "bu ay" assert'i taban+1 exact |
| D-1 | Görsel tur + Opus notları | V-1 Sistem Durumu ilk satır Sağlık + Hacim yan yana · V-2 altNot `mt-3` · V-3 oran kartı mobil `kartlar` · C-1 rate_limits fikstürü `g71a/g71b` (gerçek `health` satırlarından bağımsız) · C-2 TOTP `crypto.subtle` |

## §2 Commit tablosu (`dev`, yerel)

| Commit | Tip | İçerik |
|---|---|---|
| `901e61c3` · `de533a44` | docs | Spec + plan |
| `e6ee0e74` | feat | Dalga A |
| `32fdc836` | feat | Dalga B |
| `52cd8e78` | test | Dalga C |
| `e197ef36` | fix | D-1 |
| (bu commit) | docs | Rapor 72 + teknik-mimari + CLAUDE.md damga + yol haritası + plan notları |

## §3 Workflow koşu istatistikleri

| Koşu | Run | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|---|
| A | `wf_5c474e3f` | 4 | ≈ 0,59 M | 27 dk | 0 | Opus keşfi: 9 cron işi; orta not assert 21 |
| B | `wf_df30917a` | 7 | ≈ 0,92 M | 26 dk | 1 | Ret: `admin-shell.test.tsx` nav bekçisi sahipsizdi (Opus kapsam genişletti) |
| C | `wf_70a7ec95` | 3 | ≈ 0,51 M | 30 dk | 0 | MFA duvarı keşfi; elle SHA-1 (orta) |
| D-1 | `wf_fa3f4884` | 4 | ≈ 0,43 M | 14 dk | 0 | — |
| **Toplam** | | **18** | **≈ 2,45 M** | **≈ 97 dk** | | |

## §4 Kapanış kapısı (Fable, 2026-09-21)

- `npm run build` 940 ms · `check:bundle` 241,43 / 260 KB (Dalga A 248,39 → B'de 241,43; SistemKarti Genel Bakış eager yolundan çıktı) · lint temiz.
- pgTAP `test db` 124 dosya / 6 027 assert PASS (D-1 sonrası, e2e SONRASI reset'siz — C-1 bağımsızlık kanıtı).
- e2e `platform-sistem-egilim` 3/3 (~6 s) + `destek-gecmis-aski` 2/2.
- TAM vitest: 377 dosya / 6 822 test — **376 yeşil, 1 kırmızı: `tests/routes/calendar.test.tsx` (9 test)**. G71 ile ilgisiz, tarih bağımlı
  (kapsam dışı, §5): fikstür varsayılanı `eventDate '2026-10-05'` 2026-09-21'den itibaren takvimin "önümüzdeki 14 gün" penceresine düştü;
  etkinlik hem listede hem Yaklaşan panelinde çizildiğinden `getByText` çift eşleşme, düğme seçicileri kart yapısında bulunamıyor. 2026-09-19'daki
  G70 kapanışında (373 / 6 790) yeşildi; `vi.setSystemTime` kullanan senaryolar yeşil.
- Görsel tur (Playwright MCP, `.playwright-mcp/g71-*.png` 10 görüntü; 1280 + 375, açık + koyu): konsol temiz, 375'te taşma yok; 3 düşük kusur
  D-1 ile kapandı.

## §5 Kapsam dışı devirler

- **`tests/routes/calendar.test.tsx` tarih bağımlılığı** (yukarıda): fikstür tarihi göreli (`bugun + 30 gün`) ya da tüm senaryolara `vi.setSystemTime`
  — küçük test-hijyen işi, G71'e ait değil; kullanıcı kararı.
- **Sentry hata oranı** (K4): DSN/`SENTRY_AUTH_TOKEN` 🔒; token gelince `platform-admin` EF `sentry_stats` + 5. kart (spec §6).
- **`/admin/system` `isError` dalı:** Sağlık kartı + tam genişlik hata durumu 1280'de ilk satırın sağ yarısını boş bırakır (Opus D-1 düşük notu,
  bilinçli).
- pgTAP 119 assert 42 `isnt(…, 21)` kalıbı NULL'da fail-open (assert 40 pozitif varlık ölçtüğü için kapalı; Opus düşük notu).
- e2e TOTP 30 s pencere sınırı flake riski (GoTrue ±1 pencere; 7 koşuda görülmedi).
- `cron.job_run_details.return_message` ham ("1 row") — teknik metin, operatör ekranı; label map açılmadı.

## §6 Dersler

- **Keşif: cron kümesi grep'le sayılır.** Plan 7 iş yazdı, depoda 9 vardı (`expire-support-sessions`, `purge-prereg-submissions`); Opus bölümlemede
  düzeltti. Yeni bekçi `cron-etiket-paritesi` bundan sonra sayımı zorlar.
- **Nav öğesi ekleyen her plan `tests/components/admin-shell.test.tsx`'i (link sayısı bekçisi) sahipliğe yazar** — B tur 1'in tek nedeni.
- **`RequirePlatformAdmin` faktörsüz platform hesabını `/admin/*` altında zorunlu TOTP kurulumuna düşürür** (G43 K2); "aal1 girer" varsayımı
  yanlıştı. e2e'de MFA kurulumu UI'dan tamamlanır; HMAC için `crypto.subtle` (Node 20+ global, DOM lib tipleri), `node:crypto`/`@types/node` yok.
- **Seed verisi pgTAP'a sızar:** `seed.sql` Demo Anaokulu `created_at = now()` → "bu ay" sayımları taban + N ile ölçülür.
- **e2e yan etkisi pgTAP'ı kırar:** health EF gerçek `rate_limits` satırı bırakır; fikstür aileleri benzersiz adla (`g71a`) yazılır, sigorta
  `like 'g71%'` ile sayılır.
- **Görsel tur fikstürü:** platform yetkilisi + MFA sihirbazı "Anahtar" alanından secret okunup throwaway TOTP betiğiyle (scratchpad) doğrulanır.
- **Workflow args'a "ONAY NOTU" başlığı** — dört koşuda da Sonnet onay beklemedi (G70 B2 dersi kapandı).

## §7 Belge etkileri

teknik-mimari §7.2aa (YENİ) · §11.1 rota tablosu 23i/23j · §19 satırı · CLAUDE.md damga `20260921100000` · yol haritası (Paket 3 KAPANDI;
Sentry oranı 🔒 ayrı iş) · plan dalga notları · hafıza `g71-g73-paket3-faz8-kalanlar`.
