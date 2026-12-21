# 82 — G82 C10 Operatör Sınırları — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g82-operator-sinirlari.md` (`4d27b825`) ·
**Üst belge:** envanter Rev. 2 §C10 (rapor 62 §5 / 71 §5 "bilinçli sınırlar") · **Dal:** `dev` (canlı `aa9b3fed`; yerel commit'ler, push YOK) ·
**Yöntem:** brainstorming (bounded; kullanıcı "Onay — 4 kalem, başlat") → `fable-opus-sonnet` × 1 koşu (`wf_b6f59565` kabul tur 1).

## §1 Özet

Rapor 62/71'in operatör paneli için "bilinçli sınır" bıraktığı beş kalemden dördü açıldı: (T1) yayından kalkmış ve hiçbir okulun aboneliği/talebi
referans vermeyen **plan silinebilir** (`admin_delete_plan`, denetim `plan.deleted`); (T2) Okullar listesinde **toplu paket değiştirme**
(`admin_bulk_change_plan`, 50 tavanı, okul başına mevcut denetim satırı); (T3) **"Tüm eşleşenleri seç (en fazla 50)"** — sayfalar tavana kadar
yüklenip seçilir, tavan aşılırsa not; (T4) platform duyurusu metnindeki **`https://` adresleri şeritte ve listede tıklanabilir** (saf
`@shared/baglanti`, Markdown/kütüphane yok — kullanıcı kararı). Export tavanı (2 000) ve Realtime bilinçli olarak ertelendi.

## §2 Karar tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | Plan silme | `admin_delete_plan(p_code)` — `bulunamadi` / `plan_yayinda` / `plan_kullanimda` (iki tablo açık kontrol, FK'ya güvenilmedi); `plans.tsx` "Sil" yalnız pasif kartta + `ConfirmDialog` |
| K2 | Toplu paket | `admin_bulk_change_plan` bulk-extend kalıbı; `TopluPaketDialog` (aktif planlar, dönem sonu, not); seçim çubuğunda "Paket değiştir" |
| K3 | Tüm eşleşenler | `useSatirSecimi`/`TOPLU_TAVAN` değişmedi; `dahaGoster` döngüsü + `tumunuSec`; "ilk 50 seçildi" notu; requests/support'a uygulanmadı |
| K4 | Güvenli bağlantı | `metniBaglantilara` yalnız `https://`, sondaki noktalama kırpılır; şerit + `/admin/announcements`; `rel="noopener noreferrer"`; form ipucu |
| K5 | Hata kodları | `plan_kullanimda`, `plan_yayinda` sözlükte |
| K6 | Denetim kataloğu | `plan.deleted` SQL dizisi + `etiketler.ts` + parite testleri |
| K7 | Damgalar | `20260923170000` / `20260923180000`; CLAUDE.md damga güncellendi |
| K8 | Kapsam dışı | export tavanı → C4 raporlama; Realtime v1.1; requests/support tümünü seç; plan silmede geri al |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `4d27b825` | docs | Plan (+ rapor 81 ifade düzeltmesi) |
| `64e300f9` | feat | Sonnet-A — 2 migration + pgTAP 118 +10 (+ aksiyon dizisi testleri) |
| `505a2563` | feat | Sonnet-B — plan sil, toplu paket, tüm eşleşenler + testler |
| `e878d4ba` | docs | Plan A notu + D-1 kartı · teknik-mimari §7.2c katalog dizesi |
| `a22cfbe0` | fix | D-1 — `istanbulGunSonuIso` + üç çağrı yeri + testler |
| (bu belge) | docs | Rapor 82 · teknik-mimari §7.2q/§7.2t/§7.2z/§19 · CLAUDE.md damga · envanter C10 · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_b6f59565` (A) | 7 | ≈ 1,31 M | ≈ 54 dk | 1 | Opus dengeleme: T4 Sonnet-A'ya. Tur 0 ret: [kritik ×2, A] denetim kataloğu bekçileri — `packages/shared/src/audit-actions.ts` (migration literali ↔ katalog testi KIRMIZI) ve pgTAP 94 `admin_audit_actions` 28→29; [yüksek, A] mutasyon (a) hayatta kaldı (`subscription_requests` dalı testsiz → `g82ref2` fikstürü); [yüksek, A] `platform-audit-actions.test.ts` bayat `DENETIM_MIGRATION_EKI` (g70 → sessiz-yeşil bekçi); [orta, B] `etiketler.ts` `plan.deleted` etiketi; [düşük] dönüş değeri assert'i, `toISOString` gece yarısı (→ D-1). Kapsam dışı 4 dosya Opus atamasıyla A'ya (betik yüksek saydı, yanlış pozitif). Sonnet-A yasağa rağmen `test db` koştu (düşük süreç ihlali). Opus: 15 dosya / 240 test, mutasyon a-e KIRMIZI |
| `wf_9392df55` (D-1) | 3 | ≈ 0,32 M | ≈ 10 dk | 0 | Kabul tur 0; kırmızı önce üç dosyada KIRMIZI; admin-org-detail'e gerçek Uzat akışı +1; Opus mutasyon (saat bileşenleri sıfır / eski toISOString) KIRMIZI |

## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `supabase db reset` + `test db` | ✓ tüm migration'lar (`20260923170000`/`180000`) · **128 dosya / 6134 test PASS** (G81: 6122; +12: 118 `plan(115)`) |
| `npm run build` · `npm run lint` | ✓ 0 / 0 |
| TAM vitest | ✓ **386 dosya / 6945 test** (G81: 6929; +16, +1 dosya `tests/shared/baglanti.test.ts`) |
| `check:bundle` | ✓ 242,24 / 260 KB (+0,36 KB — `@shared/baglanti` + dialog) |
| `migration-not-in-guard` | ✓ |
| Opus kapısı | db reset + test db 6134 · tsc 0 · eslint apps/web/src + tests + packages/shared/src 0 · 15 dosya / 240 test · mutasyon (a) `subscription_requests` dalı → 118 #108 KIRMIZI, (b) tavan → #111 KIRMIZI, (c) `https?:` → shared KIRMIZI, (d) 'Sil' yayındaki karta → KIRMIZI, (e) `rel` → KIRMIZI · ağaç ve DB geri yüklendi |
| Sahiplik | A 13 dosya (supabase 5 · shared 2 · şerit/form/sözlük/testler) · B 10 dosya; ortak yok; `use-satir-secimi.ts`, `TOPLU_TAVAN`, EF'ler değişmedi |

## §6 Kapsam dışı / devirler

- **Export tavanı 2 000** → raporlama paketi (envanter C4); **Realtime** (şerit en geç 60 s) → v1.1.
- **Requests / Support listelerinde "tüm eşleşenleri seç"** — talep gelince aynı kalıp.
- **Plan silmede geri alma yok** — denetim satırı `diff {code, name}` (audit_log sütunu `diff`; plan K1'deki "meta" adı yanlıştı, Opus düzeltti) ile yeniden oluşturma bilgisini taşır.
- **"Tüm eşleşenleri seç" döngüsü tek turda doyar** — `admin_search_organizations` sayfa boyutu 50 = `TOPLU_TAVAN`; döngü ileride sayfa küçülürse anlamlı (bilgi).
- **D-1 ile kapandı: `istanbulGunSonuIso` sabit UTC+3 varsayımı — Türkiye yaz saatine dönerse tek noktadan güncellenir (Opus bilgi notu).**

## §7 Dersler

1. **Yeni denetim aksiyonu = üç bekçi:** `packages/shared/src/audit-actions.ts` kataloğu (migration literali testi), pgTAP `admin_audit_actions` kardinalitesi (91 + 94), `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI` sabiti (son `create or replace` migration'ı). Plan K6 yalnız SQL dizisi + etiket demişti — iki bekçi eksikti, tur 0 kritik.
2. **Sessiz-yeşil bekçi:** migration-eki sabiti bayatlayınca test hâlâ geçer ama korumaz; bekçinin ölçtüğü kaynak taşındığında sabit de taşınır.
3. **Fail-closed dalların her biri ayrı negatif test ister** — `plan_kullanimda`'nın ikinci tablosu testsizken mutasyon hayatta kaldı.
4. **`DatePicker` → `timestamptz`:** yerel gece yarısı `toISOString()` UTC önceki güne düşer; gün sonu dönüşümü tek yardımcıda (D-1; Türkiye sabit UTC+3).
5. **Opus kapsam dışı dosyayı bulguyla atayabilir** — betik bunu yüksek sayar; süreç doğru, gürültü kabul (G81 dersiyle aynı kalıp).
6. Yasak koşu (`test db`) Sonnet'te refleks olarak tekrarlanıyor — görev kartında yasak yazmak yetmiyor; zararsız ama paylaşılan DB'de yarış riski (Opus notu).
