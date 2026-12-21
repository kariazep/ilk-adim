# 79 — G79 SQL / pgTAP Borcu (Envanter Rev. 2 P5) — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g79-sql-borc.md` (`47933cd2`) ·
**Üst belge:** `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md` §B3, §D P5 · **Dal:** `dev` (bir önceki push `a7c67438`; bu iş yerel commit'lerde) ·
**Yöntem:** brainstorming (bounded) → `fable-opus-sonnet` × 1 koşu (`wf_d676ec4e`; Opus bölme + betik yeniden bölme + Sonnet-A ‖ Sonnet-B + Opus denetim — **kabul tur 0**).

## §1 Özet

Envanter Rev. 2'nin SQL/pgTAP borcu kapandı. **Purge kuyruğu** artık iki aşamalı kilitli: `claim_purge_queue` satırları `claimed_at` ile damgalar, eşzamanlı
ikinci Edge Function çağrısı aynı satırı alamaz; çöken bir çağrının satırları 10 dakika sonra yeniden işlenebilir (EF değişmedi). **`guardians_select`
politikası** `deleted_at is null` süzgeci aldı — soft-silinmiş veli PostgREST'te owner/öğretmen/kendi hesabı yoluyla görünmez; istemci süzgecini unutan
`attendance/api.ts:292` gibi yollar DB'de kapandı, DEFINER RPC'ler (postgres, bypassrls) etkilenmedi. **138 `not in (select current_*_ids())`
kullanımı YENİDEN YAZILMADI** (62 migration'da politika/fonksiyon yeniden yaratmanın riski, davranış kazanımı yok): dayandığı invariant — beş yardımcı
`setof uuid` döner, NULL satır üretmez — pgTAP 123 ile fikstürde kanıtlandı (≥ 1 satır VE NULL yok; boş küme totolojisi kapalı), yeni dosyalar için
`migration-not-in-guard` sürüyor. pgTAP hijyeni: 104 `col_has_check`, 106 (c) aal2 için TAZE rıza satırı (`health_data`).

## §2 Karar tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | B3.1 138 `not in (select …)` | **Bilinçli, kanıtlı kapatma** — yeniden yazım yok; pgTAP 123 (5 yardımcı × 2 assert) + bekçi eşiği `20260908100000` |
| K2 | B3.2 çift claim | `purge_queue.claimed_at` + claim gövdesi (`with secilen … for update skip locked` → `update … set claimed_at = now() … returning id, bucket, object_path`); 10 dk bayat-claim penceresi; pgTAP 107 plan(23) |
| K3 | B3.3 `has_check` | `col_has_check('public','children','status', …)` |
| K4 | B3.4 106 (c) | ikinci `legal_texts` (`health_data`) fikstürü; aal2 çağrısı `health_data` → (c0)=0 / (c2)=1 sayımları; eski `-- 7` sigortası `photo` sayımına daraltıldı (gerekçe dosyada) |
| K5 | B3.5 `guardians_select` | migration `20260923130000` drop + create (`deleted_at is null and …`); pgTAP 105 +2 negatif (owner PostgREST 0; silinen velinin kendi JWT'si 0 — Sonnet-B `organization_members` parent satırı ekleyerek kanıtı gerçek kıldı) |
| K6 | B3.6 `get_child_health_summary` bayat tanımlar | KAPSAM DIŞI (migration geçmişi değişmez; "BAYAT — kanonik" notları var) |
| K7 | Damgalar | `20260923120000` < `20260923130000`; CLAUDE.md damga satırı güncellendi |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `47933cd2` | docs | Plan |
| `feat(g79)` Sonnet-A | feat | migration `20260923120000` + pgTAP 107 (+3) + YENİ pgTAP 123 |
| `feat(g79)` Sonnet-B | feat | migration `20260923130000` + pgTAP 105 (+2) + 104 `col_has_check` + 106 (c) taze satır |
| (bu belge) | docs | Rapor 79 · teknik-mimari §4.3 / §7.2k / §7.2l / §19 · CLAUDE.md damga `20260923130000` · envanter Rev. 2 · plan notu · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_d676ec4e` (A) | 5 | ≈ 0,71 M | ≈ 30 dk | 0 | Betik yeniden bölme: plandaki 105/106 dosya adları anlamsaldı (`soft_delete_guardian` / `set_own_consent_aal2`), gerçek adlar `105_g57_veli_silme.sql` / `106_g57_riza_aal2.sql` — kapsam listesi harfi harfine eşleşmediği için betik "atanmamış dosya" saydı; Opus ikinci bölmede kartlara `ls | grep ^105` adımı yazdı, denetimde yanlış pozitif olarak düşük kaydetti |

## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `supabase db reset` (2.116.0) | ✓ 29 migration (`20260923120000`, `20260923130000` uygulandı) |
| `supabase test db` | ✓ **128 dosya / 6110 test PASS** (G78: 127 / 6093; +1 dosya, +17 assert: 107 +3, 105 +2, 106 +2, 123 +10) — 104/105/106/107/123/95 ad ad yeşil |
| `tests/migration-not-in-guard.test.ts` | ✓ (iki yeni migration'da `not in (select` 0) |
| `npx tsc --noEmit` · `deno check purge-storage` | ✓ 0 / 0 (`apps/web`, `supabase/functions` değişmedi) |
| Opus mutasyonları (psql, `db reset` ile geri) | (a) claim'den `claimed_at` koşulu çıkınca 107 #21 KIRMIZI · (b) politikadan `deleted_at is null` çıkınca 105 #15/#16 KIRMIZI · (c) 123'te `class_teachers` fikstürü boşalınca ≥1 assert'leri KIRMIZI, NULL assert'leri yeşil (totoloji kapalı) |
| Sahiplik | 7 dosya (A 3 · B 4), ortak yok |
| Önceki push CI | `35693220355` (`a7c67438`, 22 commit) **success** — lint/typecheck/deno/vitest/build/bundle/headers/pgTAP |

## §6 Kapsam dışı / devirler

- **B3.1 toptan `not exists` yeniden yazımı** — bilinçli yapılmadı; ihtiyaç doğarsa (ör. yardımcılardan biri NULL üretebilecek biçimde değişirse) pgTAP 123 önce kırmızıya düşer.
- **B3.6** `get_child_health_summary` 3 bayat tanım — migration geçmişi; kanonik notları var.
- **Purge bayat-claim penceresi 10 dk** sabit (EF `PARTI` boyutuyla orantılı; istenirse `p_yeniden_dk` parametresi ayrı iş).
- **Silinmiş velinin portal erişimi:** `guardians_select` artık kendi satırını döndürmez; `current_guardian_child_ids()` zaten `g.deleted_at is null` süzer (`20260920100000:64`, Fable kapanış keşfi) → çocuk verisi yolu da kapalı, ek iş YOK.
- Envanter Rev. 2'de kod tarafında kalan: yalnız 🔒 A grubu + ürün kararları (B2.13, A6) + kapsam dışı notlar (B4.4/B4.6/B4.7, kalan 6 `eslint-disable`).

## §7 Dersler

1. **Kapsam listesindeki dosya adları diskten alınır** (`ls`), anlamsal ad yazılmaz — betik harfi harfine eşleştirir; yanlış ad bir yeniden bölme turuna mal oldu (≈ 0,1 M).
2. **pgTAP "NULL yok" assert'i tek başına totolojiktir** — yanına `count ≥ 1` konur; Opus mutasyon (c) bunu ölçtü.
3. **`for update skip locked` işlem sonunda serbest kalır** — EF'in işlem dışı işi (storage silme) için satır damgası (`claimed_at`) + bayat pencere gerekir.
4. **Politika düzeyi soft-delete süzgeci** istemcinin unuttuğu yolları kapatır; DEFINER RPC'ler etkilenmez (postgres bypassrls); bağımlı yardımcı (`current_guardian_child_ids`) zaten `deleted_at` süzüyordu — iddia yazmadan önce yardımcı gövdesi okunur (Fable kapanışta düzeltti).
5. Tek dalga / 7 dosya / ≈ 0,7 M — SQL borcu küçük, kanıt-ağırlıklı işler için tek koşu yeterli.
