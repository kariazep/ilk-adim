# Rapor 86 — Kalan C kalemleri küçük süpürme (C5-T4 · C10 Realtime · C9 kan grubu seed · C8 kura bağlantısı)

**Tarih:** 2026-09-22 · **Plan:** `docs/superpowers/plans/2026-09-22-g86-kucuk-supurme.md` (`fbbd5dd0`) · **Koşular:** Dalga A `wf_e21ec0ff`
(kabul tur 1) · Dalga B `wf_64aae7c3` (kabul tur 1) · **Sonuç:** KAPANDI (yerel commit'ler, push YOK)

## §1 Özet

Kalan C kalemlerinin dört küçük parçası kapandı. **T1 C5-T4:** komut kutusunun tuşlama başına 5 sorgusu TEK `security invoker` RPC'ye indi (`search_komut_kutusu`; sunucu rol kapıları istemciyle aynı — parent boş, veli `child.create`, personel `staff.manage`; her bölüm `limit 5`; Türkçe İ/ı varyantları istemcide üretilip `p_varyantlar` olarak gider; like kaçışı sunucuda). Sözleşme `@shared/komut-arama` (zod), tek `useQuery`, `siniflariSuz`/`duyurulariSuz` silindi. **Bilinçli sapma (Opus orta bulgusu):** öğrenci/veli bölümlerinin sırası ad artan — eski istemci `created_at desc` (en yeni 5) veriyordu; arama kutusu için alfabetik ilk 5 tercih edildi, kullanıcıya bildirildi. **T2 C10:** platform duyuru şeridi Realtime **broadcast** ile anında tazelenir (statement tetikleyicisi `realtime.send` → topic `platform-duyuru`; `realtime.messages` yalnız-select politikası — istemci kanala yazamaz; `platform_announcements` yayına girmez, SELECT açılmaz — G40 duruşu korundu); 60 sn yoklama yedek; giriş ekranı katılmaz. **T3 C9:** seed Elif `blood_type` 'A Rh+'. **T4 C8:** devir sonuç adımında "Kura dönemini aç" (yalnız `lottery.manage` + `lottery` özelliği; dönem `cari + 1` zaten türer). Her iki dalga tur 0'da SAHTE bekçi yüzünden ret yedi (kaçış testi kısa-varyant kapısına takılıyordu; RLS öğretmenden veliyi zaten gizliyordu; kura düğmesi yalnız pozitif ölçülüyordu) — Opus'un mutasyon kapısı üçünü de yakaladı, tur 1'de kapandı. Yan bulgu: yerel `deno` yok, önceki kapı satırı sahte yeşildi; tüm EF'ler `npx -y deno@2.9.6 check` ile yeniden ölçüldü, 0 hata.

## §2 Kapsam ve kararlar

| # | Kalem | Sonuç |
|---|---|---|
| T1 | C5-T4 birleşik arama RPC'si | `search_komut_kutusu` INVOKER + sunucu rol kapıları; `@shared/komut-arama`; tek `useQuery` (`staleTime` 30 s, kök invalidasyona bağlı değil — bilinçli); `siniflariSuz`/`duyurulariSuz` silindi; **sıra ad artan** (eski `created_at desc` — bilinçli sapma, Opus orta bulgusu); migration `20260923230000`, pgTAP 125 plan(21) |
| T2 | C10 duyuru şeridi Realtime | Realtime **broadcast**: `platform_duyuru_yayin` statement tetikleyicisi → `realtime.send('{op}','degisti','platform-duyuru',true)`; `realtime.messages` `platform_duyuru_dinle` yalnız-select (authenticated, tek topic; INSERT yok); tablo yayına girmez, SELECT açılmaz (G40); istemci `usePlatformDuyuruRealtime` özel kanal + `[data-realtime]` çıpası; 60 sn yoklama yedek; giriş ekranı katılmaz; migration `20260924100000`, pgTAP 126 plan(14) |
| T3 | C9 kan grubu seed | seed Elif `child_health_profiles.blood_type` = 'A Rh+' (db reset psql kanıtı) |
| T4 | C8 kura başlatma bağlantısı | `DevirSonucAdimiProps.onKuraGit?`; kabuk yalnız `can('lottery.manage') && features.lottery` iken verir → `/lottery/draw` (dönem `cari + 1` zaten türer); metin `sonuc.kuraGit`; negatif rota testi (tur 1) |
| K9 | Kapsam dışı | evrak/aidat araması · platform paneli ⌘K · Realtime ile içerik taşıma · giriş ekranında Realtime · kura döneminin sihirbazdan yaratılması · `refetchInterval` değişikliği |

## §3 Commit'ler

| Commit | Tip | İçerik |
|---|---|---|
| `fbbd5dd0` | docs | Plan |
| `73c5867c` | feat | Dalga A Sonnet-A — migration `20260923230000` `search_komut_kutusu` + pgTAP 125 plan(21) |
| `0cd53a92` | feat | Dalga A Sonnet-B — `@shared/komut-arama` + `komut-arama-api.ts` + komut kutusu tek sorgu + testler |
| `55322375` | feat | Dalga B Sonnet-A — migration `20260924100000` Realtime tetikleyici/politika + pgTAP 126 + seed |
| `4e320040` | feat | Dalga B Sonnet-B — `usePlatformDuyuruRealtime` + şerit çıpası + devir "Kura dönemini aç" + testler + e2e |

## §4 Koşular ve kapılar

| Koşu | Ajan | Token | Süre | Kabul turu | Notlar |
|---|---|---|---|---|---|
| `wf_e21ec0ff` (A) | 6 | ≈ 1,09 M | ≈ 40 dk | 1 | Tur 0 ret: [yüksek ×2, A] iki SAHTE bekçi — `['%']` tek karakter olduğundan kısa-varyant kapısına takılıyordu (kaçış mutasyonu hayatta) ve öğretmen→veliler testinde RLS zaten veliyi gizlediğinden rol kapısı mutasyonu hayatta → tur 1: assert 21 `['%e']` + 'Deniz Annesi' child_guardians bağı (RLS görünür, tek savunma `role_can`); [orta, genel] sıra paritesi — plan K2 ad artan derken eski istemci created_at desc (bilinçli kabul); [düşük] `coalesce(g.email)` var `g.phone` yok. Opus: db reset + test db 130 / 6194, e2e komut-kutusu, mutasyon a/b/c KIRMIZI |
| `wf_64aae7c3` (B) | 7 | ≈ 1,11 M | ≈ 40 dk | 1 | Tur 0 ret: [yüksek, B] SAHTE bekçi — mutasyon c (kura kapısını kaldır) hayatta: rota testi yalnız pozitif ölçüyordu → tur 1 negatif senaryo (lottery kapalı → düğme yok); [düşük, A] pgTAP assert 11 'platform-duyuru' metin deseni → `cmd <> 'SELECT'` (Opus genel INSERT politikası ekleyip kırmızı aldı); [düşük, B] fees/api sahtesi `orgFeaturesQueryOptions`ı elle kurar (modül-içi öz-referans; kabul). Sonnet-B engeli: `dist` bayat → e2e kırmızı; Opus taze build sonrası 1 passed. Opus: db reset + test db 131 / 6209, TAM vitest 396 / 7080, e2e 1/1, mutasyon a/b/c/d KIRMIZI |

**Fable kapıları (her dalga sonrası; son değerler Dalga B):**

| Kapı | Sonuç |
|---|---|
| `supabase db reset` + `test db` | ✓ Dalga A: 130 / 6195 · Dalga B: **131 dosya / 6209 test PASS** (G85: 6174; +21 pgTAP 125, +14 pgTAP 126); `95_g40` + `27_messages` yeşil; seed psql `A Rh+` |
| `deno check` | ✓ `npx -y deno@2.9.6 check` tüm EF'ler 0 (bu dalgalarda EF değişmedi; yerel `deno` yokmuş — ders 2) |
| `npm run build` / `npm run lint` | ✓ 0 / 0 (Dalga A ve B) |
| TAM vitest | ✓ TAM: **396 dosya / 7081 test** (G85: 393 / 7048; +13 Dalga A, +20 Dalga B), Dalga A 394 / 7061 |
| `check:bundle` | ✓ 242,77 KB gzip (bütçe 260; G85: 242,63; +0,14 Realtime hook) |
| e2e | ✓ `komut-kutusu` 3/3 + `kura-kabul` 1/1 + `platform-duyuru-realtime` 1/1 (5 passed, 35,9 s; teardown notu: bir hesapta `auth.admin.deleteUser` boş hata — düşük devir) |
| Bekçiler | ✓ `tests/e2e-import-zinciri-bekcisi.test.ts` (zod zinciri; `@shared/komut-arama` yalnız `import type` mantık dosyasında), `design-guard`, `95_g40` (anon EXECUTE listesi değişmedi; yeni fonksiyonlar revoke'lu), `27_messages` (yayın üyeliği yalnız `messages`) |
| Opus kapıları | A: db reset + test db 130 / 6194, tsc/eslint 0, build 0, e2e komut-kutusu 3/3, mutasyon a/b/c KIRMIZI (tur 1) · B: db reset + test db 131 / 6209, psql `A Rh+`, tsc/eslint 0, 6 dosya 89/89, TAM vitest 396 / 7080, build 0, e2e platform-duyuru-realtime 1/1 (taze build), mutasyon a/b/c/d KIRMIZI (tur 1) |
| Sahiplik | A: Sonnet-A 2 (SQL) · Sonnet-B 7 (shared + istemci + testler; Opus shared dosyayı B'ye verdi — plandan sapma, sorun yok) · B: Sonnet-A 3 (SQL + pgTAP + seed) · Sonnet-B 11; ortak yok; 'değişmeyen' 8 dosya elleşilmedi |

## §5 Kapsam dışı / devirler

- **Sıra değişikliği kullanıcı bilgisine:** komut kutusunda öğrenci/veli bölümleri artık alfabetik ilk 5 (eskiden en yeni 5). Eski davranış istenirse 1 satır `order by` + pgTAP fikstürü.
- **`coalesce(g.email)` var, `g.phone` yok** (`20260923230000:146`) — davranışsal etki yok (null ilike → satır dışarıda); tutarlılık; sonraki SQL süpürmesi.
- **Rota testinde `orgFeaturesQueryOptions` elle kurulu sahte** (`settings-egitim-yili.test.tsx:30`) — gerçek imza değişirse sessiz sapma; `fetchOrgFeatures` modül-içi öz-referans (fees-index/dashboard kalıbı) çözülürse kaldırılır.
- **Arama anahtarı kök invalidasyona bağlı değil** (`['org', orgId, 'komut-arama', …]`, `staleTime` 30 s) — çocuk eklendikten sonra aynı sorgu 30 s bayat kalabilir; şikâyet gelirse `childrenKeys.all` öneki altına taşınır.
- **Realtime yalnız 'değişti' sinyali** taşır; içerik hâlâ DEFINER RPC'den okunur (bilinçli, K9).
- **Kalan C paketleri:** G87 C4 analitik → G88 C6/C7/C8 orta → G89 C9 aidat modeli + sunucu PDF → G90 C3 QR kiosk (kullanıcı sırası).

## §6 Dersler

1. **Sahte bekçi iki dalgada da tur 0'ı düşürdü:** (a) `['%']` tek karakter olduğundan kaçış değil kısa-varyant kapısı ölçülüyordu; (b) öğretmen→veliler testinde RLS veliyi zaten gizliyordu, rol kapısı ölçülmüyordu; (c) kura düğmesi yalnız pozitif ölçülüyordu. Kural: her kapı için NEGATİF senaryo + 'tek savunma bu mu?' sorusu (fikstürde RLS'in görünür kıldığı satır). Opus'un mutasyon kapısı üçünü de yakaladı.
2. **Yerel `deno` yok — kapı sahte yeşildi** (`command not found` + `tail` çıkışı): G83/G85 raporlarındaki 'deno 0' satırları ölçülmemişti; bugün `npx -y deno@2.9.6 check` ile tüm EF'ler 0 hata (geriye dönük temiz). Kapı satırları `PIPESTATUS[0]` ile ölçülür ([[deno-yerel-kapi]]).
3. **e2e Sonnet elinde `dist`e bağlı:** Playwright `npm run preview` ile derlenmiş paketi sunar; Sonnet build koşamadığından kaynak değişikliği e2e'ye yansımaz → Sonnet e2e'yi kırmızı gördü. Kural: e2e kabulü YALNIZ Opus kapısında (taze build sonrası) ölçülür; Sonnet kartına e2e koşusu yazılmaz.
4. **`postgres_changes` RLS SELECT ister; G40 duruşunu bozmadan Realtime = broadcast from database** (`realtime.send` + `realtime.messages` yalnız-select politikası). Kalıp: gizli tabloların 'değişti' sinyali için bu yol; içerik DEFINER RPC'de kalır.
5. **Plan 'birebir' derken ölçülmemiş boyut (sıralama):** K1/K2 kolon/kapı paritesini ölçtü, sırayı 'ad artan' diye KARAR yazdı ama 'birebir' iddiasıyla çelişti; Opus orta bulgu üretti. Plan yazarken 'aynı' iddiası her boyut (kolon, süzgeç, sıra, limit) için ayrı ayrı `grep`le kanıtlanır.
6. **`orgFeaturesQueryOptions` modül-içi öz-referans:** `vi.mock`la `fetchOrgFeatures`ı sahtelemek işe yaramaz (fees-index/dashboard kalıbı); rota testleri seçenek nesnesini elle kurar — sonraki refactoring'de enjeksiyon noktası açılırsa kaldırılır.
