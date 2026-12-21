# 66 · Teknik Devir Paketi — Kapanış Raporu (G65)

**Tarih:** 2026-09-17 · **Dal:** `dev` (push edildi: `ac15edc2..3400a36d` + bu belge commit'i) ·
**Spec:** `docs/superpowers/specs/2026-09-17-g65-teknik-devir-paketi-design.md` (§0 keşif, §1 kararlar) ·
**Plan:** `docs/superpowers/plans/2026-09-17-g65-teknik-devir-paketi.md` (Dalga A, B, C, C-1, D) ·
**Üst belge:** yol haritası Faz 8 (G61/G62/G64 devirleri) ← `docs/audit/63` §5 (K8/K9, jsdom, e2e fikstür, roster), `docs/audit/64` §6 #3,
`docs/audit/65` §6 #1-#2 ·
**Mimari:** teknik-mimari.md §8.9 / §12.2 / §12.2a / §12.3 / §7.2s roster notu / §19 ·
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A, B, C, C-1 — hepsi kabul tur 0); Fable Dalga D (tam kapı, push, bulut kanıtı). Toplam alt-ajan
maliyeti ≈ 1,99 M token / 15 ajan / ≈ 77 dk (§3). Kullanıcı: "Tüm açık kalanları sırasıyla yap" (2026-09-17) + tasarım "Onay".

## §1 Özet

Sekiz devir tek pakette kapandı:

| # | Kalem | Sonuç |
|---|---|---|
| T1 | Oran sınırında kalan süre | `assertRate` aşımda `retryAfterSec` (pencere sonu − şimdi); 10 EF / 18 site `429 {error:'hiz_siniri', retryAfterSec}`; istemci `edgeErrorCode` `hiz_siniri:<sn>`, ortak `hizSiniriMetni` "N dakika sonra tekrar dene." — mfa, prereg, kura-public (+2 rota), lottery, attendance-alerts, children; günlük kota metinleri değişmedi |
| T2 | jsdom'suz test ayrımı | vitest `projects`: `node` (saf `*.test.ts`, setup'sız, 151 dosya) + `jsdom` (`*.test.tsx` + `DOM_TS` 12, 177 dosya); tam süit **97,5 s → 83,3 s** (`environment` 356 → 180 s), 328 dosya / 6075 test aynen; `pool`/`isolate` değişmedi |
| T3 | e2e fikstür temizliği | `globalTeardown`: `E2E Anaokulu %` okulları + `e2e+…@ornek.test` hesapları service_role ile silinir (yerel-URL kilidi); e2e sonrası `db reset`siz pgTAP 117/5636 (93 #14/#16 dahil) |
| T4 | `roster` CTE O(n²) | `get_document_compliance` roster tek referans (migration `20260917110000`); 2000 çocuk ANALYZE'siz **1,4 s → 0,2 s** (≈ 6,5×); JSON/kapılar aynen, 101 değişmeden |
| T5 | Deneme çağrısı oran sınırı | `import-children-deneme:{org}` 60/saat |
| T6 | `CHILD_PHOTO_MAX_BYTES` | `@shared/children` tek kaynak; iki `api.ts` + `boyutAsimi` metni türetilir |
| K8 | e2e otomatik tetik | `workflow_run` (yalnız `main`'den değerlendiriliyordu) KALDIRILDI; `saas-ci.yml` son adımı `gh workflow run saas-e2e.yml --ref dev` — **kanıt:** CI `35192017653` bitti (07:15:32), e2e `35193635867` aynı dakika başladı (07:15:27, `workflow_dispatch`, `3400a36d`) |
| K9 | `lottery-report` 546 | pdf-lib/fontkit/551 KB font tembel yükleme + başarısızlıkta `docker logs supabase_edge_runtime`; **kanıt:** otomatik e2e 10/10 yeşil, `kura-kabul` dahil (546 önceki gün 1 kez; `35185933046` ve `35193635867` yeşil) |

## §2 Commit tablosu (`dev`, push edildi)

| Commit | Tip | İçerik |
|---|---|---|
| `83049e34` | docs | Spec + plan |
| `bf04b236` | feat | Dalga A: roster tek referans + perf, retryAfterSec (EF), deneme 60/saat, lottery-report lazy import |
| `8750d8d9` | docs | Plan A notu (ACL düzeltmesi) |
| `2770ff2c` | feat | Dalga B: istemci süre metni (7 tüketici), `CHILD_PHOTO_MAX_BYTES` |
| `ffd56725` | docs | Plan B notu |
| `2a3cb1b8` | test | Dalga C: vitest projeleri, e2e teardown, K8 dispatch, K9-a log |
| `9391d29f` | docs | Plan C notu + C-1 |
| `3400a36d` | test | Dalga C-1: `workflow_run` kaldırıldı, `configDefaults.exclude` |
| (bu commit) | docs | Rapor 66, teknik-mimari, CLAUDE.md damga, yol haritası, plan D notu |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G65-A | `wf_e46ccb2d-fc1` | 4 | ≈ 0,59 M | 23,3 dk | kabul, tur 0 | düşük: `manage-mfa` GoTrue `over_request_rate_limit` aktarımı süre taşımaz (tasarım gereği); Sonnet-A plan taslağındaki `service_role` grant'ini reddetti (HEAD ACL korundu — doğru) |
| G65-B | `wf_43f16f9d-cbc` | 4 | ≈ 0,66 M | 20,0 dk | kabul, tur 0 | düşük ×2: `hiz-siniri.ts` grep ölçütü JSDoc/property adını saydı; `MFA_METIN.hatalar` sözlüğü tam-anahtar tablosu olarak da kullanılıyor |
| G65-C | `wf_376adf6e-f0c` | 4 | ≈ 0,48 M | 25,0 dk | kabul, tur 0 | orta: `workflow_run` + dispatch çift koşu riski (`main`'e geçince) → C-1; düşük ×3: `DOM_TS` 12 (`auth-api-legal` `window.location`), `exclude` varsayılanı eziyor → C-1, teardown `audit_log` önce siler (immutability trigger) |
| G65-C1 | `wf_86ab96f4-3f5` | 3 | ≈ 0,26 M | 8,7 dk | kabul, tur 0 | — |

Toplam: 15 ajan, ≈ 1,99 M token, ≈ 77 dk. Ret YOK.

## §4 Kapanış kapısı (Fable, 2026-09-17)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga) |
| Tam vitest (sessiz ortam) | **328 dosya / 6075 test, 83,3 s** (önce 97,5 s; node 151 + jsdom 177) |
| pgTAP (`db reset` + `test db`) | **117 / 5636 PASS**; e2e teardown sonrası `db reset`siz de PASS (Opus C) |
| `deno check` | 11 EF temiz |
| `vite build` · `check:bundle` · `check:headers` | temiz; bütçe içinde (Dalga D koşusu) |
| Perf `g65_roster_olcum.sql` (2000 çocuk, ANALYZE'siz) | önce 1 521 / 1 421 / 1 319 ms → sonra 256 / 204 / 208 ms (Opus bağımsız 1 317-1 378 → 201-207) |
| yml | `js-yaml` iki dosya ayrışıyor |
| Bulut | CI `35184230011` (G64 push) yeşil → elle e2e `35185933046` 10/10 (2,7 dk) · CI `35192017653` (G65 push) yeşil → **otomatik** e2e `35193635867` 10/10 (2,5 dk) — K8/K9 kanıtı |

## §5 Kapsam dışı devirler

1. `manage-mfa` GoTrue oran sınırı aktarımı (`over_request_rate_limit`) süre taşımaz → istemci varsayılan metni gösterir; GoTrue `Retry-After` başlığı okunursa ileride eklenebilir.
2. `MFA_METIN.hatalar` sözlüğünün kod→metin tablosu olarak çift görevi (`hizSiniriBaslik` içeride) — düşük; ayrı `hataBasliklari` nesnesi olabilir.
3. e2e teardown `audit_log` satırlarını siler — yalnız yerel/CI, e2e org'ları; canlıda çalışmaz (URL kilidi). Kalıcı çözüm istenirse `audit_log.organization_id` FK'sı `on delete cascade` (denetim kayıtları org silinince zaten anlamsız) — ürün/hukuk kararı.
4. Kampüs sütunu (rapor 65 §6 #3) ve Faz 8 ürün kalemleri (8.1 / 8.4 / 8.5 / 8.6; 8.3 🔒 U3).
5. K9'un kesin kök nedeni: 546 bir kez görüldü, iki bulut koşusunda tekrar etmedi; `docker logs` adımı bir dahaki sefere kanıt üretir.

## §6 Dersler

- **Plan taslak kod blokları da ACL kuralına uyar:** A1 taslağı `grant … service_role` yazdı; görev kartı "HEAD ACL birebir" dedi, Sonnet karta uydu — taslak kod HEAD'den kopyalanarak yazılmalı.
- **PostgreSQL'de `min/max(uuid)` yok** → `(array_agg(id))[1]` (G64'te de).
- **`workflow_run` yalnız varsayılan daldan değerlendirilir** (rapor 63); dal-bağımsız tetik CI'ın kendi son adımından `gh workflow run`dır; ikisi birden çift koşu üretir.
- **vitest `exclude` varsayılanı ezer** → `[...configDefaults.exclude, ...liste]`.
- **`audit_log_degistirilemez` tetikleyicisi `on delete set null`'u da reddeder** (SET NULL bir UPDATE'tir) — org silme akışları önce denetim satırlarını ele almalı.
- **Grep ölçütü JSDoc ve property adını sayar** (üçüncü kez): "UI literal'i yok" ölçütü `messages.ts` dışı dosyada kullanıcı cümlesi aranarak yazılır.
- **jsdom ayrımı somut kazanç:** `environment` maliyeti yarıya indi; saf `.test.ts` dosyaları artık otomatik `node`.
- Tek-Sonnet dalgalar (C-1: 3 ajan, 0,26 M, 8,7 dk) küçük düzeltmeler için ekonomik.

## §7 Belge etkileri

teknik-mimari §8.9 (`retryAfterSec`, `import-children*` satırı) · §12.2 (vitest projeleri) · §12.2a/§12.3 (K8 revizyonu, `workflow_run` kaldırıldı) ·
§7.2s roster notu (T4) · §19 satırı · CLAUDE.md damga `20260917110000` · yol haritası Faz 8 notu · plan D notu · hafıza `g65-teknik-devir-paketi`.

## §8 K9-b — kök neden ve kapanış (2026-09-17, ek)

G66 push'unun otomatik e2e'si `35237051891` `kura-kabul`u düşürdü (10 / 11); §1 K9 satırındaki "tembel yükleme + docker logs" hafifletmesi
kanıt üretti: edge-runtime logu `lottery-report` isolate'inde 7 istekte "CPU time soft limit → hard limit reached → request cancelled by
supervisor" (546). Yerel/CI runtime `cpuTimeHardLimitMs: 2000`; canlı Supabase da ~2 s/istek — CANLI riskti.

**Spike (Fable, Deno 2.5 + pdf-lib 1.17 + fontkit 1.1, 60 satırlık tutanak yükü):** Inter-Regular.ttf (411.640 bayt, 90 GSUB + 10 GPOS lookup)
846 ms; `pyftsubset --layout-features=''` ile üretilen 471 glifli 27 KB alt küme 58 ms; yalnız-kerning 150 ms; 300 satır: 3 846 → 160 ms.
Yük fontun boyutu değil, fontkit'in her `widthOfTextAtSize`/`drawText`te işlettiği OpenType kurallarıydı (tutanak yazıcısı kelime kelime ölçer).

**Düzeltme (`G65-K9b`, `wf_8b9e443d-903`, 3 ajan, ≈ 0,43 M token, 29,8 dk, kabul tur 0; commit `e56f5ed9`):** `_shared/inter-base64.ts` Inter'in
Latin + Latin-ext + Türkçe + noktalama/₺/≥/⚠ alt kümesiyle yeniden üretildi (27.472 bayt, md5 `acbfd275…`, GSUB/GPOS yok, kerning yok — bilinçli;
üretim komutu modül başlığında, kaynak md5 `4145168e…`), `embedFont(..., {subset:false})` aynen; iki tüketici EF değişmedi; yeni bekçi
`apps/web/tests/shared/inter-font-bekcisi.test.ts` (sihirli bayt, ≤ 64 KB, cmap/glyf/hmtx var, GSUB/GPOS yok, tüketici EF sayısı 2, kör tarama
sigortası). Fable kapısı: bench (modül fontu) 60 satır **35 ms**, 300 satır **61 ms**; örnek PDF'te Türkçe harfler/₺/tire/ok doğru; bekçi 6/6 +
use-locations bekçisi; `tsc`/lint; `deno check` iki EF; yerel e2e `kura-kabul` **7,6 s** (önce 1,6 dk zaman aşımı). Bulut kanıtı: §8 sonu.
Opus düşük: `lottery-report/index.ts` satır 69/227 yorumları hâlâ "551 KB" diyor (kapsam dışı, devir); U+2208/U+2500/U+2550 kaynak fontta da yok
(yalnız yorumlarda geçiyor). Ders: **546 / CPU sınırı = düzen tabloları; PDF fontları özellik tablosuz alt küme olarak gömülür.**

**Bulut kanıtı (2026-09-17):** push `e56f5ed9`+`df260756` → CI `35255582598` yeşil (17:54 → 18:16) → otomatik e2e `35257860436` **11 / 11 yeşil** (2,2 dk); `kura-kabul` **11,3 s** (önceki koşuda 1,6 dk zaman aşımı + retry). K9 KAPANDI.
