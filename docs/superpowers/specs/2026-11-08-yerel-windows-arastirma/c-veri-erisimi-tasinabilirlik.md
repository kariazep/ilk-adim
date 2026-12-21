# Görev C — Veri Erişimi ve Veritabanı Taşınabilirlik Denetimi

> **Tarih:** 2026-11-08 · **HEAD:** `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` (dal `dev`)
> **Kapsam:** YALNIZ ARAŞTIRMA. **Depo salt-okunur kaldı:** hiçbir dosya değiştirilmedi ya da oluşturulmadı; `npm install`, build, `db reset`, `vitest`, `tsc` KOŞULMADI. `git status --porcelain` çalışmanın başında da sonunda da boştu (§7 K00).
> **Okur:** yazılımcı olmayan ürün sahibi + sonraki planlama turunda raporu okuyacak teknik ajanlar.
> **Amaç:** Uygulamayı yerelde (tek Windows bilgisayarında, tek kullanıcıyla) çalıştırmak için üç aday "yerel arka uç" seçeneğini (A gömülü gerçek PostgreSQL + PostgREST · B PGlite · C SQLite'a tam yeniden yazım) kodun GERÇEK durumuna göre boyutlandırmak.
> **İşaretler:** **⚠ DOĞRULANMALI (Görev D)** = dış araç/ürün yeteneği, ben kesin bilmiyorum, webde araştırılmalı · **⚠ DOĞRULANMALI (spike)** = yalnız küçük bir deneme (prototype) gösterebilir · **⚠ DOĞRULANMALI (Görev A/B)** = rol/abonelik/web ayrımına dayanan, kesin ürün kararı olmayan sezgisel sınıflandırma.
> **Dosyalar:** ölçüm betikleri ve ham çıktılar `C:/Users/omrko/AppData/Local/Temp/claude/af73dd9badc5e586/e100b697-b721-4e56-a8cb-d048b06ab241/scratchpad/yerel-windows-arastirma/c-calisma/` altındadır (bu raporda `$C` diye anılır). Hepsini tek komutla yeniden üretmek için: `bash $C/calistir-hepsi.sh`.

---

## Terimler (ilk geçtiği yerde de açıklanır)

| Terim | Tek cümleyle |
|---|---|
| **Supabase** | Şu anki uygulamanın arkasındaki hazır "veritabanı + giriş + dosya depolama + küçük sunucu programları" hizmeti. |
| **PostgreSQL (Postgres)** | Verilerin tutulduğu açık kaynaklı veritabanı programı; Supabase'in kalbi de budur. |
| **PostgREST** | Postgres tablolarını ve fonksiyonlarını web adresleri (HTTP) olarak sunan küçük, hazır sunucu. `supabase-js` bununla konuşur. |
| **supabase-js** | Arayüz kodunun Supabase ile konuştuğu hazır JavaScript kütüphanesi (`supabase.from(...)`, `supabase.rpc(...)`). |
| **RPC** | Veritabanının İÇİNDE yazılmış, adıyla çağrılan fonksiyon (burada: PL/pgSQL). İş kuralları çoğunlukla bunlardadır. |
| **PL/pgSQL** | Postgres'in kendi içindeki programlama dili; fonksiyonlar bununla yazılmış. |
| **RLS** (Row Level Security) | "Bu kullanıcı bu satırı görebilir mi?" kararını veritabanının kendisinin verdiği kural katmanı (politika). |
| **SECURITY DEFINER** | Fonksiyonun çağıranın değil, fonksiyonu yazanın yetkisiyle çalışması (RLS'i bilinçli aşmak için). |
| **Edge Function (EF)** | Supabase'de çalışan küçük sunucu programı (Deno ile). Bu projede 26 tane. |
| **pgTAP** | Postgres için birim test çerçevesi; bu projede veritabanı mantığını 7.197 iddiayla sınıyor. |
| **pg_cron** | Postgres'in içinde zamanlanmış iş çalıştıran eklenti (ör. her gece geciken faturaları işaretle). |
| **JWT** | Giriş yapmış kullanıcıyı gösteren imzalı kimlik belirteci; PostgREST bunu okuyup "kim bu?" diye bakar. |
| **GoTrue / Supabase Auth** | Supabase'in giriş (e-posta, şifre, MFA, Google) servisi. |
| **Sidecar** | Ana uygulamayla birlikte arka planda çalışan yardımcı program (ör. Postgres, PostgREST). |
| **PGlite** | Postgres'in tarayıcı/Node içinde çalışan WebAssembly (WASM) sürümü — ⚠ DOĞRULANMALI (Görev D). |
| **Shim ("kabuk")** | Eksik bir platform parçasının yerine konan küçük taklit katman (ör. sahte `auth.uid()` fonksiyonu). |
| **AST** | Kaynak kodu satır satır değil, yapısıyla (ağaç) okuyan ayrıştırıcı; sayımlar bununla yapıldı (yorum satırları ve çok satırlı yazım biçimi sayımı bozmaz). |
| **Baseline** | 267 geçmiş migration'ı tek bir "son durum" şema dosyasına sıkıştırmak. |

---

## Yönetici özeti (ürün sahibi için)

1. **En değerli varlık veritabanı katmanı.** İş kuralları Edge Function'larda değil, veritabanının içinde: **303 canlı PL/pgSQL fonksiyonu (≈25,9 bin satır), 90 tablo (hepsinde RLS açık), 212 RLS politikası, 101 tetikleyici**; hepsi **7.197 pgTAP iddiasıyla** korunuyor. Bu katman standart PostgreSQL'dir; Supabase'e özgü bağımlılıkları sınırlı ve tek tek sayılabilir (§2).
2. **Arayüzün veri erişimi dar bir dikişten geçiyor.** Tüm istemci tek bir `supabase` nesnesine bağlı; bu nesneyi **89 dosya** içe aktarıyor ve bunların 70'i özel "api" dosyası. Toplam **501 çağrı yerinin 354'ü (%71) PostgREST** (`from` 192 + `rpc` 162), kalan 147'si Supabase'in diğer servisleri: giriş 32, Edge Function 94, dosya depolama 17, canlı yayın (realtime) 4 (+5 ham `fetch`). Arayüz kodu (≈154 bin satır) veri katmanının (≈24 bin satır, %15,6) dışında Supabase'i hiç tanımıyor (§1).
3. **Edge Function'lar çoğunlukla "ince"**: yetki kontrolü + tek RPC çağrısı. 26 EF'in 10'u web/SaaS'a özgü (platform yönetimi, deneme e-postası, davet, MFA, herkese açık sayfalar…; kod satırının ≈%24'ü). Kalanlar PDF üreten (pdf-lib), dosya yükleme-vekili (imzalı URL + dosya türü doğrulama) ve dış servis (yapay zekâ, SMS, drand) çağıran programlar. Deno'ya bağımlılıkları yalnız `Deno.env.get` ve `Deno.serve` (`Deno.readFile` yalnız yorumlarda geçiyor) (§3).
4. **Hiç beklenmedik platform bağımlılığı yok.** `pg_net`, `vault`, `pgsodium` gerçek kodda **0** kez geçiyor (yalnız "bunları KURMADIK" diyen yorumlarda). `auth.jwt()` yalnız MFA düzeyi (`aal`) için kullanılıyor. 10 zamanlanmış iş (pg_cron) var; hepsi tek bir SQL fonksiyonunu çağırıyor (§2).
5. **pgTAP 149 dosyanın 145'i Supabase'e özgü şeylere dayanıyor** (sahte kullanıcı tablosu `auth.users`, rol değiştirme, JWT bilgisi) — ama kullandıkları yüzey çok küçük; küçük bir "kabuk" ile değişmeden çalışır (§4).
6. **Üç seçenek:** **A** (gerçek PostgreSQL 17 + PostgREST gömülü) SQL varlığını **%100**, arayüzü **≈%92–98** korur, iş büyüklüğü **orta**. **B** (PGlite) SQL'i ⚠ **%90–100** korur ama PostgREST yok → 354 çağrı için çevirici gerekir; **büyük**. **C** (SQLite'a yeniden yazım) SQL'in **%0'ını** koruyabilir (303 fonksiyon + 7.197 test yeniden); **çok büyük** (§5).
7. **Öneri:** **A**, bir karar kapısıyla (2–3 günlük spike: Windows'ta PG17+PostgREST açılış/boyut/antivirüs + PGlite karşılaştırması). **Her seçenekte `organization_id` kolonları ve RLS KORUNSUN** (tek sabit organizasyon satırı); söküm 249 fonksiyonu, 212 politikayı ve 233 istemci fonksiyonunu etkiler ve hiçbir kazanç getirmez (§5.5, §6).

---

## §0 Tek bakışta ölçüm tablosu

> "Kanıt" sütunundaki `K..` kimlikleri §7'deki komutlardır. "AST" = TypeScript ayrıştırıcısıyla yapılan ölçüm (yorum satırları hariç, çok satırlı zincirler dahil). Görev metnindeki sayılarla farklar §7.2'de listelenmiştir.

### 0.1 İstemci (`apps/web/src`)

| # | Ölçüm | Değer | Kanıt |
|---|---|---|---|
| 1 | İzlenen dosya / `.ts`+`.tsx` / satır | 762 / 760 / ≈153.357 | K01 |
| 2 | `features/*` klasörü | **56** (görev metni 58) | K01 |
| 3 | `supabase` istemcisini (`lib/supabase`) içe aktaran dosya | **89** (70 api dosyası, 9 hook, 5 route, 5 diğer) | K03 |
| 4 | `@supabase/supabase-js`'i doğrudan içe aktaran (yalnız tip/hata sınıfı) | 5 dosya (`features/auth/api.ts`, `auth/messages.ts`, `auth/sifre-yenileme.ts`, `mfa/messages.ts`, `hooks/use-session.tsx`) + `lib/supabase.ts` | K03 |
| 5 | Toplam `supabase.*` çağrı yeri | **501** (+5 ham `fetch`) | K02 |
| 6 | `.from('tablo')` çağrı yeri | **192**, 47 dosya, **78 ayrı ad (76 tablo + 2 görünüm)** + 1 dinamik (`data-export/api.ts` `okuTablo`) | K02, K04 |
| 7 | `.rpc('fn')` çağrı yeri / ayrı RPC | **162** / 61 dosya / **154** | K02, K04 |
| 8 | `functions.invoke('ef')` çağrı yeri | **94**, 25 dosya, **25 ayrı EF** (26. EF `health` ham `fetch` ile) | K02, K04 |
| 9 | Storage işlemi / dosya / kova | **17** / 12 / **9 kova** (görev metni 4) / 4 işlem türü | K02 |
| 10 | Realtime | **4** çağrı yeri (2 kanal: `org-mesajlar-${orgId}`, `platform-duyuru`) | K02 |
| 11 | `supabase.auth.*` | **32** çağrı, 14 dosya, 16 farklı yöntem | K02 |
| 12 | Ham `fetch` (istemci dışı) | 5 çağrı, 4 dosya | K02 |
| 13 | Veri-katmanı dosyaları (89) | 24.084 ham satır, 15.969 kod satırı, **547 dışa aktarılan fonksiyon**; `src`'nin %15,6'sı | K06 |
| 14 | `api` katmanı dışındaki çağrı yeri | 30 (auth 17, from 5, rpc 4, realtime 4) | K02 |
| 15 | `useQuery(` / `useMutation(` / `invalidateQueries(` | 314 (172 dosya) / 207 (123) / 215 (122) | K07 |
| 16 | `queryKey:` / anahtar fabrikası (`export const xKeys = {`) | 523 (228 dosya) / 51 (50 dosya) | K07 |
| 17 | `import.meta.env.*` kullanımı | 23 (6 ayrı `VITE_*` + `DEV`) | K08 |
| 18 | PostgREST'e özgü: gömülü ilişki seçimi `tablo(kolon)` | **33** çağrı yeri (+ ≤4 dinamik); derinlik 1: 23, 2: 7, 3: 3 | K05 |
| 19 | `!inner` / `!fkey_adı` ipucu / takma ad `x:tablo(...)` / `(count)` / `order(…, {foreignTable})` | 3 / 2 / 1 / 2 / **0** çağrı yeri | K05 |
| 20 | `count: 'exact', head: true` | 9 | K05 |
| 21 | `.or('…')` / `.in()` / `.range()` / `.single()` / `.maybeSingle()` | 12 / 27 / 1 / 13 / 27 çağrı | K05 |
| 22 | İstemciden doğrudan tablo YAZMA (`insert/update/delete`) | **20** çağrı (9 tablo); yazma ağırlıkla RPC (162) ve EF (94) üzerinden | K05 |
| 23 | Vitest dosyası (`apps/web/tests`) / `vi.mock(lib/supabase)` eden | **534 izlenen dosya** (görev metni 48) / **101** | K09 |
| 24 | e2e spec / satır / GoTrue-service_role-Mailpit'e bağlı dosya | **36** (görev metni 30) / 8.811 / 13 | K09 |

### 0.2 Veritabanı (`supabase/migrations`, `supabase/tests`)

| # | Ölçüm | Değer | Kanıt |
|---|---|---|---|
| 25 | Migration dosyası / satır / bayt | **267** / 89.631 / ≈4,3 MB | K10 |
| 26 | Ayrıştırılan SQL ifadesi (yorumsuz) | 3.260 | K11 |
| 27 | Tablo (canlı) / görünüm / RLS açık | **90** / 2 / **90 (hepsi)** | K13 |
| 28 | RLS politikası (son durum) | **212** (347 `create` − 133 `drop` − 2 `drop table … cascade` ile düşen) | K13 |
| 29 | Tetikleyici (son durum) | 101 (17 ayrı tetikleyici fonksiyonu) | K13 |
| 30 | `create [or replace] function` ifadesi | **646** (583 `or replace` + 63 `create`) | K12 |
| 31 | Ayrı fonksiyon adı (hiç tanımlanmış / son durumda canlı) | 307 / **303** (270 plpgsql + 33 sql); 155'i en az bir kez yeniden tanımlanmış (en çok ×12) | K12 |
| 32 | **SECURITY DEFINER** — ham `grep` eşleşmesi | **718** satır, 217 dosya | K16 |
| 33 | … yorum olmayan satır = DEFINER içeren fonksiyon tanımı ifadesi | 591 | K16, K12 |
| 34 | … hiç DEFINER tanımlanmış ayrı fonksiyon | 293 | K12 |
| 35 | … **son durumda DEFINER (GERÇEK sayı)** / INVOKER | **274** / 29 (303 içinde) | K12 |
| 36 | Fonksiyon gövde satırı toplamı (son durum) | 25.941 (en uzun: `lottery_engine` 1.058, `save_lottery` 817) | K19 |
| 37 | `pg_cron` işi (ayrı ad) / `create extension pg_cron` | **10** / 9 ifade (+ `pgcrypto` 1) | K18 |
| 38 | `auth.uid()` (yorumsuz oluşum / dosya) | 871 / 178 → 182 fonksiyon + 20 politika | K14, K15 |
| 39 | `auth.jwt()` | 110 / 45 → 53 fonksiyon + 31 politika; **yalnız `->> 'aal'`** | K14, K15 |
| 40 | `auth.role()` / `auth.identities` / `auth.refresh_tokens` | **0 / 0 / 0** | K14 |
| 41 | `auth.users` (toplam / FK `references` / okuma-birleştirme) | 108 oluşum (65 dosya) / **68 FK** (44 dosya) / 22 dosya; 14 fonksiyon okur; 1 tetikleyici (`on_auth_user_created`) | K14, K15 |
| 42 | `auth.mfa_factors` / `auth.sessions` | 2 oluşum (2 işlev) / 1 oluşum (1 işlev) | K14, K15 |
| 43 | `auth.*` toplam (yorumsuz) | **1.092** oluşum, 192 dosya | K14 |
| 44 | `current_setting('request.*')` | 10 oluşum, 9 dosya (hepsi `request.headers` → `x-forwarded-for`); `request.jwt.claims` doğrudan: **0** | K14, K15 |
| 45 | `storage.objects` / `storage.buckets` / `storage.foldername` | 59 / 19 / 63 oluşum; 19 dosya; **9 kova**, 19 `storage.objects` politikası | K14, K13 |
| 46 | `net.http*` / `pg_net` / `vault` / `pgsodium` (gerçek kod) | **0 / 0 / 0 / 0** (4 migration + 2 EF + `config.toml` içinde yalnız "KURULMADI" yorumu) | K27 |
| 47 | `service_role` (yorumsuz oluşum / dosya) | 365 / 159 | K14 |
| 48 | `grant` / `revoke` ifadesi | **548** (216 dosya; hedef: authenticated 467, service_role 316, anon 38) / **838** (202 dosya) | K17 |
| 49 | `supabase_realtime` yayını / `realtime.*` | 1 migration (`messages`) / 1 işlev + 1 politika (`realtime.send`, `realtime.messages`) | K14, K26 |
| 50 | PL/pgSQL özellik kullanımı (son durum) | jsonb 185 fn; `RAISE EXCEPTION` 225 fn; kilit/yarış (`FOR UPDATE`, advisory) 67 fn; advisory 12 fn; `LATERAL` 14 fn (72 oluşum); `AT TIME ZONE` 28 fn; dinamik `EXECUTE` **0**; `pg_catalog` sorgusu **0** | K19, K21 |
| 51 | `organization_id` ilk kolon / başka sırada / yok (tablo) | 60 / 23 / 7 (7 global tablo) | K20 |
| 52 | Bileşik FK `(organization_id, …)` / `unique(organization_id…)` / indeks | 28 / 33 / 98 | K20 |
| 53 | Fonksiyonların `organization_id`'ye atıf yapanı | 249 / 303 | K19 |
| 54 | pgTAP dosyası / iddia (plan toplamı) | **148** (+ `supabase/tests/veli_portali.sql` = **149**) / 7.140 (+57 = **7.197**) | K23 |
| 55 | pgTAP — `auth.users` fikstürü / rol değiştirme / `request.jwt.claims` | 136 dosya (171 `insert`) / 140 / 138 | K23 |
| 56 | pgTAP — Supabase-özgü bağımlılığı olmayan | 4 dosya | K23 |

### 0.3 Edge Function ve ortak paket

| # | Ölçüm | Değer | Kanıt |
|---|---|---|---|
| 57 | EF sayısı (`_shared` hariç) / izlenen `.ts` | **26** / 70 | K22 |
| 58 | EF kod hacmi | ≈20,2 bin ham satır; ≈12,9 bin yorumsuz-boş-olmayan (≈11,5 bin `_shared` hariç) | K22 |
| 59 | `Deno.*` kullanımı | `Deno.env.get` 129 · `Deno.serve` 47 (yorumlar dahil) · `Deno.readFile` 3 (yorumda); `EdgeRuntime` **0** | K22 |
| 60 | EF'te `npm:` içe aktarma | `supabase-js@2.118.0` (32 satır), `pdf-lib` (3), `@pdf-lib/fontkit` (1) | K22 |
| 61 | EF → `packages/shared` içe aktarma | **0** (ikiz kopyalar + parite testleri) | K24 |
| 62 | `packages/shared` | 63 dosya, 10.161 satır; tek dış bağımlılık `zod`; yalnız `crypto.subtle` | K24 |
| 63 | `verify_jwt = false` EF | 5 (`accept-invite`, `lottery-verify`, `health`, `public-prereg`, `trial-emails`) | K22 |

---

## §1 İstemci veri katmanı (`apps/web/src`)

### 1.1 Tek giriş noktası

`apps/web/src/lib/supabase.ts` bütün uygulamanın **tek** `createClient(url, anonKey)` çağrısıdır (`export const supabase`). Kodda `SupabaseClient` tipi hiç anılmıyor (parametre olarak istemci geçirilen fonksiyon yok); her dosya `supabase`'i modül düzeyinde içe aktarıyor. Bu, "dikiş yerinin" **tek bir dosya** olduğu anlamına gelir: `lib/supabase.ts`'in içini değiştirmek (örn. `global.fetch` vermek ya da `supabase`'e uyumlu bir nesne döndürmek) 89 dosyayı tek tek değiştirmeden bütün veri trafiğini yönlendirebilir.

89 dosyanın dağılımı (K03, K06):

| Tür | Dosya | Çağrı yeri |
|---|---|---|
| `api.ts` / `api/*.ts` / `*-api.ts` (veri katmanı) | 70 | 471 |
| Hook (`use-session`, `use-organization`, `use-profile`, `use-messages-realtime`, `use-platform-duyuru-realtime`, `use-shift-counts`, `use-okul-paketi`, `use-personel-paketi`, `use-platform-admin-self`) | 9 | 13 |
| Route (`guards.tsx`, `mfa-gate.tsx`, `organization-suspended.tsx`, `auth/admin-login.tsx`, `auth/dogrulama.tsx`) | 5 | 7 |
| Diğer (`bulletins/unread.ts`, `messages/unread.ts`, 3 MFA bileşeni) | 5 | 10 |

En büyük veri dosyaları: `features/lottery/api.ts` (2.347 satır, 46 çağrı, 46 dışa aktarılan fonksiyon), `parent-portal/api.ts` (1.851 satır), `children/api.ts` (972), `fees/api.ts` (957), `privacy/api.ts` (785), `bulletins/api.ts` (769).

### 1.2 Çağrı türleri

| Tür | Çağrı yeri | Dosya | Taşıma anlamı |
|---|---|---|---|
| `from` (PostgREST tablo/görünüm) | 192 | 47 | PostgREST gerekir (A) ya da çevirici (B) ya da yeniden yazım (C) |
| `rpc` (PostgREST fonksiyon) | 162 | 61 | Aynı |
| `functions.invoke` (EF) | 94 | 25 | Yerel işleyici / doğrudan RPC |
| `storage.from(...)` | 17 | 12 | Yerel dosya sistemi bağdaştırıcısı |
| `auth.*` | 32 | 14 | Büyük çoğunlukla silinir (tek kullanıcı) |
| `channel/removeChannel` | 4 | 2 | Silinir (iki özellik de rol/platforma özgü) |
| ham `fetch` | 5 | 4 | Silinir ya da yerel adrese çevrilir |

### 1.3 `.from('tablo')`: 192 çağrı yeri

- Hedef: **191 çağrı yerinde tablo adı sabit dize**, 1'inde dinamik; sabit adların ayrı sayısı **78** (76 tablo + `v_dashboard_stats`, `v_dashboard_stats_by_location`). Veritabanında 90 canlı tablo var; **14 tabloya istemci HİÇ doğrudan dokunmuyor** (yalnız RPC/EF üzerinden): `audit_log, idempotency_keys, rate_limits, drivers, guardian_court_orders, mfa_recovery_codes, retention_policies, purge_queue, lottery_entries, lottery_entry_secrets, lottery_secrets, platform_announcements, announcement_reads, invoice_items`.
- Dosya dağılımı (ilk 12): `lottery/api.ts` 20 · `bulletins/api.ts` 13 · `parent-portal/api.ts` 13 · `summaries/api.ts` 13 · `classes/api.ts` 9 · `locations/api.ts` 8 · `privacy/api.ts` 8 · `attendance/api.ts` 7 · `fees/api.ts` 7 · `subscription/api.ts` 7 · `announcements/api.ts` 6 · `attendance-alerts/api.ts` 5.
- En çok sorgulanan tablolar: `children` 14 · `profiles` 10 · `classes` 7 · `applications` 7 · `child_contacts` 6 · `guardians` 6 · `daily_bulletins` 6 · `daily_reports` 6 (tam liste Ek-1).
- **Okuma ağırlıklı:** 172 `select` zinciri; yazma yalnız **20** zincir (7 `insert`, 9 `update`, 4 `delete`) ve 9 tabloda: `announcements, announcement_templates, events, classes, class_teachers, locations, user_locations, organizations, profiles`. Geri kalan bütün yazma RPC/EF üzerinden.

### 1.4 `.rpc('fn')`: 162 çağrı yeri / 154 ayrı RPC

- 154 RPC'nin **hepsi** veritabanında var; **150'si SECURITY DEFINER**, 4'ü INVOKER. Dil: 151 plpgsql, 3 sql.
- Dönüş türleri (K19): `void` 47 · `jsonb` 43 · `uuid` 26 · `table(...)` 21 · `setof` 1 · `int/integer` 12 · `text` 3 · `timestamptz` 1.
- Argüman sayısı: 0 → 6 fonksiyon, 1 → 62, 2 → 39, 3 → 16, 4 → 19, 5 → 5, 6 → 5, 7 → 2; **39'u tek `p jsonb` parametreli**.
- Birden çok yerden çağrılan: `accounting_children_list` ×3, `log_pii_view` ×3, `get_child_health_summary` ×2, `set_own_consent` ×2, `set_consent` ×2, `get_my_suspended_orgs` ×2.
- Ön ek dağılımı: `admin_*` 30 (platform paneli), `get_*` 22, `save_*` 22, `log_*` 8, `create_*` 6, `delete_*` 6, `resolve_*` 5, `analytics_*` 5 … (tam liste Ek-2).
- Hata sözleşmesi (K31): RPC `raise exception 'kod'` fırlatır (225 işlev). İstemcide **318 satır `throw new Error(error.message)`** (67 dosya) bu kodu aynen taşır, ≈226 yerde `error.message.includes(…)`/`startsWith(…)` ile ayırt edilir ve `features/*/messages.ts` Türkçe metne eşler. **SQLSTATE koduna doğrudan bakan yalnız 4 satır** (3 dosya: `announcements/api.ts` `'23505'`, `classes/api.ts` `'42501'`, `locations/api.ts` `'23505'` ×2). → Hangi arka uç seçilirse seçilsin `error.message` AYNI kod dizesini taşımalı (ve o 4 yerde `error.code` SQLSTATE olmalı); tam PostgREST hata şekli `{code, message, details, hint}` korunursa hiçbir şey değişmez.

### 1.5 `functions.invoke('ef')`: 94 çağrı yeri / 25 EF

`manage-lottery` 18 · `manage-fees` 7 · `manage-child-documents` 6 · `manage-mfa` 5 · `manage-staff` 5 · `ai-assistant` 4 · `manage-bulletin-photos` 4 · `manage-child` 4 · `manage-guardian-documents` 4 · `manage-driver-documents` 4 · `manage-payment-receipts` 4 · `manage-finance-documents` 4 · `manage-media` 4 · `manage-attendance-alerts` 3 · `document-pdf` 3 · `manage-support` 3 · `accept-invite` 2 · `help-center` 2 · `public-prereg` 2 · `lottery-verify` 1 · `lottery-report` 1 · `create-organization` 1 · `platform-admin` 1 · `trial-emails` 1 · `purge-storage` 1.

Hata sözleşmesi tek yerde: `features/shared/edge-error.ts` `edgeErrorCode(error)` (42 dosya kullanıyor) — `FunctionsHttpError.context` bir `Response`'tur, gövde `{ error: '<kod>', retryAfterSec? }`. Yerel bir "functions" katmanı HTTP durum koduyla aynı gövdeyi döndürürse bu yardımcı DEĞİŞMEDEN çalışır.

### 1.6 Storage: 17 çağrı yeri, 9 kova, 4 işlem

| Kova | Çağrılar (istemci) |
|---|---|
| `documents` | `uploadToSignedUrl` ×5, `createSignedUrl` ×1 |
| `child-photos` | `upload` ×1, `createSignedUrl` ×1 |
| `report-photos` | `upload` ×1, `createSignedUrl` ×1 |
| `org-logos` (tek PUBLIC kova) | `upload` ×1, `getPublicUrl` ×1 |
| `bulletin-photos`, `finance-documents`, `class-media`, `payment-receipts`, `support-attachments` | `uploadToSignedUrl` ×1'er |

Görev metni "4 bucket" diyor; **migration'larda 9 kova yaratılıyor** (`insert into storage.buckets`: `org-logos, child-photos, report-photos, documents, class-media, bulletin-photos, payment-receipts, support-attachments, finance-documents`). `teknik-mimari.md §8.5` tablosu yalnız 5 kovayı gösteriyor — doküman bayat. Desen: 5 kovaya (`bulletin-photos`, `finance-documents`, `class-media`, `payment-receipts`, `support-attachments`) istemci için HİÇ kova-özel `storage.objects` politikası açılmamış; "imzalı yükleme URL'i EF'den al → `uploadToSignedUrl`" ve "imzalı okuma URL'i" (K02, K13).

İstemcinin kullandığı yüzey yalnız 4 yöntem (`upload`, `uploadToSignedUrl`, `createSignedUrl`, `getPublicUrl`). EF tarafı ek olarak `createSignedUploadUrl`, `remove`, `list`, `download`, `info` kullanıyor (EF'lerde 67 `storage` noktası; K22).

### 1.7 Realtime: 2 kanal

`features/messages/use-messages-realtime.ts` (öğretmen↔veli mesajlaşma; `postgres_changes`) ve `features/platform-duyuru/use-platform-duyuru-realtime.ts` (`realtime.send` yayını; platform sahibinin duyurusu). Birincisi veli/öğretmen rolüne, ikincisi SaaS platformuna özgü → tek yönetici + yerel kurulumda **ikisi de kalkar**; yerel arka uçta Realtime gerekmez.

### 1.8 `supabase.auth.*`: 32 çağrı, 14 dosya

`mfa.getAuthenticatorAssuranceLevel` 5 · `mfa.listFactors` 4 · `getUser` 3 · `signOut` 3 · `signInWithPassword` 2 · `updateUser` 2 · `mfa.challengeAndVerify` 2 · `mfa.unenroll` 2 · `getSession` 2 · `signInWithOAuth` 1 · `signUp` 1 · `resetPasswordForEmail` 1 · `resend` 1 · `setSession` 1 · `mfa.enroll` 1 · `onAuthStateChange` 1. Yoğunluk: `features/auth/api.ts` 10 · `mfa/components/*` 8 · `use-session.tsx` 2 · `routes/auth/dogrulama.tsx` 2 · `data-export/use-okul-paketi.ts` 2 · `announcements/api.ts` 2. Tek kullanıcıda bunların büyük çoğunluğu (giriş/kayıt/MFA/Google/şifre sıfırlama) anlamını yitirir; geriye oturum durumunu sağlayan `use-session.tsx`/`guards.tsx` ile birkaç `getUser()` kalır.

### 1.9 Ham `fetch` (supabase-js dışı): 5 çağrı, 4 dosya

`features/kura-public/api.ts` (herkese açık kura sayfası, 2 çağrı: `kuraFetch`, `fetchKuraTakip`), `features/lottery/verify-api.ts` (1), `platform-admin/api/export.ts` (1), `platform-admin/api/health.ts` (1). Hepsi `${VITE_SUPABASE_URL}/functions/v1/...` adresine; hepsi web/platforma özgü → büyük olasılıkla silinir.

### 1.10 TanStack Query ve merkezileşme

Veri katmanı **özellik başına merkezileşmiş, genel olarak merkezileşmemiş**: her `features/<x>/api.ts` kendi `xKeys` anahtar fabrikasını (51 adet), kendi satır→DTO eşlemelerini (`as XRow[]` ile elle tipleme: 43 dosya; **üretilmiş DB tipi yok**) ve `if (error) throw new Error(error.message)` kalıbını taşır. Depo katmanı arayüzü (Repository) yoktur; ekranlar `useQuery`/`useMutation` içinde api fonksiyonlarını doğrudan çağırır. `lib/query.ts` yalnız `QueryClient` varsayılanları (retry 1, staleTime 30 sn, odakta yenileme kapalı).

Çok kiracılılık istemciye de işlemiş (K07, K20): 205 `['org', orgId, …]` anahtar öneki (70 dosya), 114 dosyada `useOrganization()`, **233 dışa aktarılan api fonksiyonu `orgId`'yi ilk parametre alıyor**, 168 `.eq('organization_id', …)` süzgeci ve 101 `organization_id: orgId` gövdesi. → `organization_id`'yi sökmek istemciyi de kapsamlı biçimde değiştirmek demektir (§5.5).

### 1.11 `import.meta.env.*`

| Değişken | Kullanım yeri | Yerelde |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | `lib/supabase.ts`, `kura-public/api.ts`, `lottery/verify-api.ts`, `platform-admin/api/export.ts`, `platform-admin/api/health.ts` (5 dosya) | Yerel adres/anahtar; 4'ü zaten silinecek |
| `VITE_TURNSTILE_SITE_KEY` | 6 dosya (giriş, kayıt, şifre unuttum, admin-login, ön kayıt formu, okul detay) | Silinir (bot koruması) |
| `VITE_GOOGLE_GIRIS` | `auth/components/sosyal-giris.tsx` | Silinir |
| `VITE_SENTRY_DSN`, `VITE_DEPLOY_SHA` | `lib/sentry.ts`, `platform-admin/components/sistem-karti.tsx` | Silinir/yerel günlük |
| `import.meta.env.DEV` | `admin-shell.tsx`, `sidebar.tsx`, `router.tsx` | Kalır |

### 1.12 Sonuç: üç dikiş yeri

1. **`lib/supabase.ts`** — tek nesne. `createClient(url, key, { global: { fetch } })` ile bütün Supabase HTTP trafiği (`/rest/v1`, `/functions/v1`, `/storage/v1`, `/auth/v1`) tek bir yerel fonksiyona yönlendirilebilir. Bu önek varsayımının repodaki kanıtı: e2e testleri `'/rest/v1/rpc/…'`, `'/functions/v1/…'`, `'/storage/v1/object/sign/documents/'` adreslerini doğrudan kullanıyor (`e2e/abonelik-suresi.spec.ts`, `e2e/aidat-kalemler.spec.ts`).
2. **Oturum/giriş** — `use-session.tsx`, `guards.tsx`, `features/auth/*`, `mfa/*` (≈14 dosya, 32 çağrı): "sabit yerel oturum" ile değiştirilir. Seeded-session hilesi (supabase-js'in oturum deposuna sabit uzun ömürlü oturum yazmak; yalnız `/auth/v1/user` ve `/logout` taklidi) `use-session`/`guards` kodunu hiç değiştirmeden çalıştırabilir — ⚠ DOĞRULANMALI (spike).
3. **EF/Storage çağrıları** — ya yerel ağ geçidi taklidiyle (94 + 17 çağrı yeri DEĞİŞMEZ) ya da çağrı yerleri doğrudan `.rpc()`/IPC'ye çevrilerek.

Ayrıca testler: 101 vitest dosyası `lib/supabase`'i `vi.mock` ediyor (45'i `.tsx` ekran testi, 56'sı `.ts`), 281 test dosyası bir `api` modülü içe aktarıyor. **Veri katmanı imzaları (api fonksiyonları) korunursa** bu testlerin hepsi çalışmaya devam eder; imzalar değişirse yeniden yazılırlar.

---

## §2 Veritabanı platform bağımlılıkları (`supabase/migrations`)

> Yöntem: her migration yorumlardan arındırıldı (dolar-tırnaklı gövdeler dahil), ifadelere bölündü (3.260 ifade), `create/drop function/policy/trigger` olayları sırayla işlenip **son durum** çıkarıldı (K11–K13). Doğrulama: ayrıştırıcının bulduğu `admin_*` fonksiyonlarından `mfa_gerekli` kapılı olan sayısı **45**, `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql`'in belgelediği `B0` sayımıyla (45) BİREBİR aynı; pgTAP toplamı 149 dosya / 7.197 iddia `teknik-mimari.md §19` G116 K11 kaydıyla (149 / 7 197) aynı.

### 2.1 Envanter

| Nesne | Sayı | Not |
|---|---|---|
| Migration dosyası | 267 | `20260727214711_platform.sql` … `20261020130000_g114_import_staff_kampus.sql`; 89.631 satır |
| Tablo (canlı) | 90 | hepsinde `enable row level security`; 93 `create table` ifadesi = 91 benzersiz ad (`applications` ve `lottery_results` Kura v2 göçünde `drop table … cascade` ile düşürülüp yeniden yaratılmış; `lottery_draws` düşürülüp yeniden YARATILMAMIŞ; geçici `g20_sayac` de düşürülmüş) |
| Görünüm | 2 | `v_dashboard_stats`, `v_dashboard_stats_by_location` (`security_invoker`) |
| Fonksiyon (son durum) | 303 | 270 plpgsql + 33 sql · 274 DEFINER + 29 INVOKER · gövde 25.941 satır |
| Politika (son durum) | 212 | select 129 · insert 17 · update 16 · delete 16 · all 34 (347 `create` − 133 `drop` − 2 `drop table cascade`) |
| Tetikleyici (son durum) | 101 | 17 ayrı tetikleyici fonksiyonu; tarih boyunca 23 `for each statement` ifadesi (15 dosya) |
| `grant` / `revoke` ifadesi | 548 / 838 | G40 "kapalı grant modeli" (§2.7) |
| `pg_cron` işi | 10 | §2.2 |
| Depolama kovası | 9 | §1.6 |
| `create extension` | 10 ifade | `pg_cron` ×9, `pgcrypto` ×1 (başka eklenti YOK: `pg_trgm`, `unaccent`, `citext`, `tsvector`, GiST, `uuid-ossp` hiç yok) |

### 2.2 Zamanlanmış işler (pg_cron) — 10 iş, hepsi TEK bir SQL fonksiyonunu çağırır

| İş adı | Zamanlama (UTC cron) | Çağırdığı fonksiyon | Yerelde |
|---|---|---|---|
| `mark-overdue-invoices` | `30 0 * * *` | `mark_overdue_invoices()` | uygulama içi zamanlayıcı |
| `cleanup-idempotency-keys` | `0 1 * * *` | `cleanup_idempotency_keys()` | (idempotency yalnız EF'te; tek kullanıcıda gereksiz olabilir) |
| `cleanup-rate-limits` | `15 1 * * *` | `cleanup_rate_limits()` | gereksiz (oran sınırı kalkar) |
| `scan-attendance-alerts` | `45 1 * * *` | `scan_attendance_alerts()` | zamanlayıcı |
| `purge-departed-children` | `0 2 * * *` | `purge_departed_children()` | zamanlayıcı (KVKK imha) |
| `purge-audit-log` | `15 2 * * *` | `purge_audit_log()` | zamanlayıcı |
| `purge-prereg-submissions` | `45 2 * * *` | `purge_prereg_submissions()` | ön kayıt kalkarsa gereksiz |
| `anonimize-lottery-applications` | `30 3 * * *` | `anonimize_lottery_applications()` | zamanlayıcı (KVKK) |
| `scan-trial-notifications` | `0 5 * * *` | `scan_trial_notifications()` | abonelik kalkınca gereksiz |
| `expire-support-sessions` | `*/5 * * * *` | `expire_support_sessions()` | platform destek oturumu kalkınca gereksiz |

Çıkarım: **pg_cron yerine uygulama içi zamanlayıcı yeterli** — hepsi saf SQL fonksiyonu, hiçbiri Edge Function çağırmıyor. Migration'larda `pg_net` ile EF tetikleme köprüsü bilinçli olarak KURULMAMIŞ (G24, G26, G57, G72 yorumları). Dikkat: bunlar günlük işler; bilgisayar kapalıysa o gün çalışmaz → zamanlayıcıya "açılışta kaçırılanı telafi et" mantığı gerekir. 11 migration dosyası `cron.*` / `create extension pg_cron` içerir (K14, K26).

### 2.3 `auth.*` bağımlılığı — gereken en küçük kabuk (A ve B için)

| Nesne | Kullanım (yorumsuz) | Son durumda nerede | Ne için | Kabuk (en küçük) |
|---|---|---|---|---|
| `auth.uid()` | 871 oluşum, 178 migration | **182 fonksiyon + 20 politika** | "şu anki kullanıcı kim" — `current_role()`, `current_org_ids()`, hemen her RPC'nin yetki kapısı | `select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub','')::uuid` |
| `auth.jwt()` | 110, 45 migration | 53 fonksiyon + 31 politika | **yalnız `->> 'aal'`** (MFA düzeyi: `aal2`); başka claim okunmuyor | `select coalesce(nullif(current_setting('request.jwt.claims', true),'')::jsonb,'{}'::jsonb)` — MFA kalkınca kullanımlar silinir |
| `auth.role()` | **0** | — | — | gerekmez (isteğe bağlı) |
| `auth.users` | 108 oluşum, 65 migration | 14 fonksiyon okur | **68 FK** (`created_by uuid references auth.users(id)` …), `eposta_dogrulanmis()`, e-posta okuyan davet/admin RPC'leri | tablo: `instance_id, id (PK), aud, role, email, email_confirmed_at, raw_user_meta_data, last_sign_in_at, created_at` — okunan kolonlar: `id` 33, `email` 31, `last_sign_in_at` 3, `email_confirmed_at` 1 |
| `eposta_dogrulanmis()` (G110) | 1 fonksiyon | `current_org_ids`, `current_role`, `ef_rol_baglami`, `current_guardian_child_ids`, `current_teacher_*` + 2 destek RPC'si | `auth.users.email_confirmed_at is not null` | **Kabuktaki sabit kullanıcının `email_confirmed_at` DOLU olmalı; aksi halde bütün yetki yardımcıları boş döner ve uygulama "hiçbir şey yok" görür** |
| `auth.mfa_factors` | 2 oluşum | `mfa_dogrulanmis_faktor_var()`, `hesap_dogrulanmis_faktor_var()` → **31 politikanın `aal2` koşulu** | MFA | boş tablo `(user_id, status)` ya da fonksiyonları sabit `false` döndürecek şekilde yeniden tanımla |
| `auth.sessions` | 1 oluşum | `mfa_oturumlarim()` (1 RPC) | oturum listesi | MFA ekranıyla birlikte kalkar |
| `auth.identities`, `refresh_tokens`, `mfa_challenges`, `mfa_amr_claims` | **0** | — | — | gerekmez |
| `on_auth_user_created` tetikleyicisi (`handle_new_user`) | 1 | `auth.users` üzerinde | yeni kullanıcıya `profiles` satırı + hukuki onay kaydı | yerelde `profiles` satırını doğrudan eklemek yeter; tetikleyici zararsız kalabilir |
| `current_setting('request.headers')` | 10 oluşum, 9 migration | 4 fonksiyon (`request_ip()` → `x-forwarded-for`) | oran sınırı için IP | gerekmez (oran sınırı kalkar); PostgREST bu GUC'yi zaten set eder |
| `current_setting('request.jwt.claims')` | **0 doğrudan** | — | (yalnız `auth.uid()/jwt()` içinde) | — |

Kolon-seviyesinde `auth.users` okuyan 14 fonksiyon: `accept_invitation, create_staff_invitation, admin_get_organization, admin_list_org_staff, admin_list_audit, admin_list_audit_actors, admin_get_org_usage, admin_list_support_sessions, admin_log_password_reset, admin_list_platform_announcements, list_my_support_sessions, admin_create_organization, claim_trial_notifications, eposta_dogrulanmis` — tek kullanıcıda yalnız `eposta_dogrulanmis()` anlamlı kalır (diğer 13'ü davet/platform/destek/deneme).

`supabase/tests/database/*` fikstürleri ise `request.jwt.claims`'i `set_config` ile kendisi kuruyor (138 dosya) — kabuk aynı sözleşmeyi (`auth.uid()` GUC'den okur) kullanırsa testler değişmeden çalışır (§4).

### 2.4 `storage.*`, `realtime.*`, `pg_net`/`vault`/`pgsodium`

- **storage**: 19 migration; 59 `storage.objects`, 19 `storage.buckets`, 63 `storage.foldername` oluşumu. 9 kova `insert into storage.buckets` ile yaratılıyor (+ MIME ve boyut sınırı `update`'leri). Son durumda **19 politika `storage.objects` üzerinde** (`org_logos_*` 4, `child_photos_*` 4, `report_photos_*` 4, `documents_select` 1, `destek_salt_okuma_*` 3, `abonelik_kapisi_*` 3). Yerel dosya sistemi kullanılırsa `storage.objects` satırı hiç oluşmaz; yine de 19 migration `storage.*`'ı ister → ya boş kabuk tablolar ya da baseline (§2.11).
- **realtime**: `20260805103000_mesajlasma_sema.sql` → `alter publication supabase_realtime add table public.messages;` · `20260924100000_g86_platform_duyuru_realtime.sql` → `realtime.send`, `realtime.messages` politikası, `realtime.topic()`. İkisi de rol/platform özelliği; yerelde kalkar.
- **`net.http_*` / `pg_net` / `vault` / `pgsodium`**: görev metni "3 dosya" diyor. Gerçek durum: **gerçek kodda 0 kullanım**. Yalnız yorumda geçiyor: `20260816110000_g24_uyari_tarama.sql`, `20260820110000_g26_saklama_imha.sql`, `20260909160000_g57_purge_queue_rpc.sql`, `20260922100000_g72_deneme_bitis_epostasi.sql` (4 migration) + `functions/purge-storage/index.ts`, `functions/trial-emails/index.ts` + `config.toml` (`# [db.vault]` yorum). Hepsi "pg_net YOKTUR / KÖPRÜ KURULMAZ" kararını anlatıyor. **Veritabanı hiçbir zaman dışarıya (EF'e, internete) çağrı yapmıyor** — yerelde de yapması gerekmiyor.
- `supabase_functions`, `extensions.*` şeması, `authenticator` rolü: migration'larda **0** atıf.

### 2.5 SECURITY DEFINER'ın GERÇEK sayısı

| Aşama | Sayı | Anlam |
|---|---|---|
| `grep -i 'security definer'` ham satır eşleşmesi | **718** (217 dosya) | yorumlar, yeniden tanımlamalar dahil |
| … yorum olmayan satır (= DEFINER'lı fonksiyon-tanımı ifadesi) | **591** | aynı fonksiyonun her yeniden tanımı ayrı sayılır |
| … hiç DEFINER olarak tanımlanmış ayrı fonksiyon | **293** | |
| … **son durumda canlı DEFINER fonksiyon** | **274** (303 canlı fonksiyonun %90,4'ü) | **GERÇEK sayı** |
| … son durumda INVOKER | 29 | `save_attendance`, `save_daily_reports`, `role_can`, `lottery_shuffle`, `lottery_engine`, tüm `g41_*` saf yardımcılar, `set_updated_at`, `request_ip`, … |

Hepsi `set search_path` taşıyor (274/274; `set search_path`siz hiçbir DEFINER tanımı yok). İstemcinin çağırdığı 154 RPC'nin **150'si DEFINER**; yani istemci yetkilendirmesi büyük ölçüde fonksiyon içindeki `current_role()/role_can()` kapılarına dayanıyor, RLS'e değil.

### 2.6 Fonksiyon envanteri (303) — kim çağırıyor, ne içeriyor

| Sınıf | Sayı | Not |
|---|---|---|
| İstemci RPC'si | 154 | §1.4 |
| Yalnız Edge Function'ın çağırdığı | 57 | EF'lerin 65 farklı RPC'sinden 8'i istemciyle ortak; 20'si `admin_*` (platform-admin) |
| Tetikleyici fonksiyonu | 17 | `set_updated_at, protect_platform_admin_flag, handle_new_user, on_class_soft_delete, assign_default_location, create_default_*` … |
| `pg_cron` işi | 10 | §2.2 |
| Politika yardımcısı | 14 | `current_org_ids, current_role, role_can, current_location_ids, current_teacher_class_ids/child_ids, current_guardian_child_ids, user_can_access_location, guardian_sees_class_on, mfa_dogrulanmis_faktor_var, destek_yazma_engelli, yol_cocuk_org_uyumlu, abonelik_gecerli, current_org_yonetim_ids` |
| İç yardımcı | 51 | `lottery_engine`, `lottery_shuffle`, `g41_*`, `save_application`, `save_lottery`, `approve_lottery`, `enroll_application`, `eposta_dogrulanmis`, `abonelik_donemi_gecerli`, … |

Özellik profili (son durum, 303 gövde; K19, K21): jsonb işlevi **185**; `raise exception` **225** (hata kodu sözleşmesi istemciye bunlarla akar); kilit/yarış (`for update`, advisory, `skip locked`) **67** (advisory: 12 işlev, 38 oluşum/24 migration); CTE 15; `lateral` 14 işlev (72 oluşum/34 migration); pencere fonksiyonu 5; `at time zone`/`Europe/Istanbul` 28; `translate()` 3; `lower/upper/initcap` 16; **dinamik `execute` 0; sistem kataloğu sorgusu 0**; pgcrypto (`digest/hmac/gen_random_bytes`) 7 işlev gövdesi (`lottery_shuffle, lottery_engine, lottery_lock, lottery_draw, g41_tier_seed, submit_prereg, save_prereg_settings`).

**Yetki yardımcıları tek noktadır:** `current_role(` 143 fonksiyonda, `role_can(` 126 fonksiyonda; politikalarda `current_role` 148, `role_can` 119, `current_location_ids` 67, `current_org_ids` 48 kez. 303 fonksiyonun 249'u `organization_id`'ye atıf yapar. → "tek yönetici rolü" kararı SQL'de **iki yardımcıyı (`current_role`, `role_can`)** değiştirerek (ör. her zaman `owner`) 143+126 fonksiyona dokunmadan sağlanabilir; veli/öğretmen dalları (`current_guardian_child_ids`, `current_teacher_*`) ölü kod olarak kalır, temizliği ayrı iş. ⚠ DOĞRULANMALI (Görev A/B).

**Abonelik kapısı satır-temelli:** 103 fonksiyon `subscriptions` tablosunu okur (94'ü `abonelik_yok`, 26'sı `ozellik_yok` fırlatır); `abonelik_gecerli(org)` yalnız 14 fonksiyonda. Kapı tipik olarak `subscriptions.status in ('active','trialing') and current_period_end > now()` aramasıdır (`abonelik_gecerli` tanımı; satır içi kapılar küçük farklarla aynı kalıptadır) → **yerelde kalıcı (örn. yıl 2999) tek bir `subscriptions` satırı bu 103 fonksiyona dokunmadan kapıyı açık tutar.** Temiz yol: yardımcıları `true` döndürecek şekilde yeniden tanımlamak + satır-temelli 103 yeri tek tek temizlemek (büyük iş). ⚠ DOĞRULANMALI (Görev A/B).

**Kura (lottery) modülü tek başına en büyük özellik:** 37 fonksiyon, 6.276 gövde satırı (**PL/pgSQL'in %24,2'si**), 13 pgTAP dosyası, ≈16,6 bin satır istemci (`features/lottery`, `features/kura-public`, `routes/lottery`, `routes/kura*`), istemcide 46 çağrı yeri. Karar (kalacak mı?) boyutu doğrudan etkiler (açık soru Ö4).

Ürün-sadeleştirmesine duyarlılık için **sezgisel** sınıflama (ad+gövde; ⚠ DOĞRULANMALI Görev A/B): web/SaaS'a özgü adaylar (`admin_*`+platform 51, destek 12, abonelik/deneme 8, MFA/hesap/hukuki-onay 13, davet/üyelik 12, herkese açık ön kayıt-kura-oran sınırı 16) ≈ **112 fonksiyon (%37 adet, gövdenin ≈%23'ü = 5.998 satır)**; rol yardımcıları 13 (%4,3 adet, %0,7 satır); geriye ≈ **178 "alan" fonksiyonu (%58,7 adet; gövdenin %76,2'si = 19.771 satır)** çekirdek olarak kalır. (Çekirdek 178 alan fonksiyonunun da 84'ü `abonelik_yok` fırlatır, 76'sı `subscriptions` tablosunu okur, 122'si `current_role(`, 106'sı `role_can(` kapısı taşır — K19, `$C/alan-kapi.cjs`; yani "tek rol" ve "abonelik yok" kararları alan fonksiyonlarını da kapsar, ama §2.6'daki yardımcı/kalıcı-satır yöntemiyle gövdelere dokunmadan karşılanabilir.)

### 2.7 `grant` / `revoke` deseni (G40 kapalı grant modeli)

`teknik-mimari.md §4.6` ve `CLAUDE.md` G40 kuralı: yeni tablo/sequence "kimse erişemez" doğar; her fonksiyon `revoke all on function … from public, anon, authenticated` üçlüsüyle başlar.
- `grant` 548 ifade, 216 dosya: nesne türü — fonksiyon 422 (`grant execute … to authenticated` 373), tablo ≈113, şema 12; hedef — `authenticated` 467 · `service_role` 316 · **`anon` 38** (herkese açık sayfa RPC'leri).
- `revoke` 838 ifade, 202 dosya: fonksiyon 773 (public 466 · anon 378 · authenticated 341 · service_role 46).
- 4 `alter default privileges for role postgres in schema public revoke …` (G40, `20260828260000_g40_grant_paritesi.sql`). Bunlardan biri **`maintain`** ayrıcalığını anar → bu ayrıcalık yalnız **PostgreSQL ≥ 17**'de vardır; `supabase/config.toml` zaten `major_version = 17`. Yerel PG'nin sürümü 17+ olmak zorunda (ya da o satır düzenlenir).
- Çıkarım: kabuktaki rollerin **adları** önemli — `anon`, `authenticated`, `service_role` (+ PostgREST için `authenticator`) yoksa 1.386 grant/revoke ifadesi hata verir. Roller varsa hepsi değişmeden uygulanır.

### 2.8 RLS ve politikalar (tek kullanıcıda anlamı §5.5'te)

90 canlı tablonun 90'ında `enable row level security`; 212 politika. Politika gövdelerinin başvurduğu işlevler: `current_role` 148 · `role_can` 119 · `current_location_ids` 67 · `current_org_ids` 48 · `auth.jwt()`+`mfa_dogrulanmis_faktor_var` 31'er · `current_guardian_child_ids` 25 · `storage.foldername` 25 · `auth.uid()` 20 · `current_teacher_child_ids` 18 · `current_teacher_class_ids` 11 · `yol_cocuk_org_uyumlu` 6 · `destek_yazma_engelli` 4 · `abonelik_gecerli` 4. 212 politikanın 169'u `to` yan tümcesiz (= `public` rolü), 43'ü `to authenticated`; **162'si `current_*` yardımcılarından birine dayanır**; 134'ü `organization_id` içerir.

### 2.9 `organization_id` ve çok kiracılılık izi

Tablo (90 canlı): ilk kolon 60 · başka sırada 23 · yok 7 (global: `organizations, profiles, plans, rate_limits, mfa_recovery_codes, platform_announcements, user_legal_acceptances`). Bileşik FK `(organization_id, …)` 28 (15 dosya), `unique(organization_id…)` 33, `organization_id` ile başlayan indeks 98. Tetikleyiciler `new.organization_id`'yi 9 yerde damgalıyor. 249/303 fonksiyon, 134/212 politika ve istemcinin 233 fonksiyonu buna bağlı (§1.10).

### 2.10 Sürüm ve özellik bağımlılıkları

- **PostgreSQL ≥ 17** (yukarıdaki `maintain`). Başka sürüme özgü sözdizimi yok: `merge`, `json_table`, `nulls not distinct`, `uuidv7`, sanal üretilmiş kolon, **0**. `security_invoker` görünüm (PG15+) 4 migration. `gen_random_uuid()` (PG13+ çekirdek) 99 oluşum.
- **Eklenti:** yalnız `pgcrypto` (varsayılan şema `public`; `digest(` çıplak çağrılıyor, fonksiyonlar `set search_path = public, pg_temp` taşıdığından `pgcrypto` `public`'te olmalı) ve `pg_cron`.
- **Yerel ayar (locale) ve saat dilimi:** migration'larda `collate`/locale yok; 28 fonksiyon `Europe/Istanbul` kullanıyor; 16 fonksiyon `lower/upper/initcap`, 27 gövde metin kolonuna `order by` içeriyor. **Türkçe Windows'ta `initdb` varsayılanı OS yerel ayarı (tr-TR) olur ve `lower('I')` = `ı` gibi davranışlar e-posta/ad karşılaştırmalarını bozabilir** → `initdb` bilinçli olarak `C`/`UTF8` (ya da `en_US`-benzeri) ile kurulmalı; pgTAP bunun oracle'ı. ⚠ DOĞRULANMALI (spike).
- **İlişkisel özellik yüzeyi:** dizi kolonu 10, jsonb kolonu 19, `timestamptz` kolonu 198, kısmi indeks 28, check kısıtı 245, FK 260, `on delete cascade` 147 (K21; create/alter table ifadelerindeki kaba kolon sayıları, tarih boyunca — son-durum DEĞİL; yalnız SQLite için önem taşır).
- **Mantık özeti:** PostgreSQL'in standart özelliklerini yoğun kullanıyor ama egzotik hiçbir şey yok; gerçek bir PostgreSQL 17 hepsini çalıştırır. PGlite'ın aynı yüzeyi (pgcrypto, `SET ROLE`, ifade-düzeyi tetikleyici, advisory kilit) destekleyip desteklemediği ⚠ DOĞRULANMALI (Görev D).

### 2.11 Migration geçmişi ve baseline fırsatı

646 fonksiyon-tanımı ifadesi 303 canlı fonksiyona iniyor (155 fonksiyon ≥1 kez yeniden tanımlanmış; `upsert_child_with_guardians` ×12, `admin_audit_actions` ×11, `create_organization_with_setup` ×8, `enroll_application` ×8, `role_can` ×8); 347 `create policy` ifadesi 212 canlı politikaya (133 `drop`, 2 tablo-cascade). 267 migration'ın **124'ü** Supabase-platform atfı taşıyor (`auth.jwt`, `auth.users` FK, `storage`, `cron`, `realtime`…), **82'si** yalnız `auth.uid()`, **61'i hiç atıf taşımıyor** (K26).
→ Yerel kurulum için 267 dosyayı sırayla koşturmak yerine, **bir PG'de üretilen "son durum" şema anlık görüntüsü (baseline)** ile başlayıp yalnız yeni migration'ları sıraya eklemek: ilk açılışı hızlandırır, `cron/storage/realtime` atıflarını ayıklama imkânı verir. Dezavantaj: baseline ile 267 migration'ın aynı son durumu verdiği ayrıca doğrulanmalı (şema karşılaştırması + pgTAP). ⚠ DOĞRULANMALI (spike). Baseline dosyasının boyutu ölçülmedi (veritabanı kurulmadığı için).

---

## §3 Edge Function envanteri (`supabase/functions`)

### 3.1 26 EF + `_shared` (19 dosya, ≈1,4 bin kod satırı)

Kod satırı = yorum ve boş satır hariç (kaba, K22). `rpc/from/stor` = EF kaynağındaki `.rpc(`, `.from(` (tablo), `.storage` nokta sayısı.

| EF | Kod satırı | rpc/from/stor | Tür | Dış bağımlılık | Yerelde |
|---|---:|---|---|---|---|
| `accept-invite` | 86 | 1/1/0 | ince (JWT→`accept_invitation`); GoTrue admin 1 | — | davet kalkar → **sil** |
| `ai-assistant` | 584 | 1/6/0 | kalın (yapay zekâ proxy'si) | **Gemini** (`_shared/model.ts`, `GEMINI_API_KEY`) | opsiyonel/çevrimiçi |
| `create-organization` | 67 | 1/0/0 | ince (`create_organization_with_setup`) | — | ilk-açılış betiği |
| `document-pdf` | 1.035 | 4/13/3 | **PDF üretici** (makbuz, kayıt formu, sözleşme…) | `pdf-lib` | **koru** (Node) |
| `health` | 49 | 0/1/0 | ince (uptime) | — | **sil** |
| `help-center` | 1.880 | 0/1/0 | bilgi tabanı (4 rol konusu) + model | Gemini | statik kısım koru; model opsiyonel |
| `lottery-report` | 1.108 | 0/16/3 | **PDF tutanak** | `pdf-lib`, **drand** (`api.drand.sh`) | koru (drand opsiyonel) |
| `lottery-verify` | 260 | 3/3/0 | herkese açık doğrulama (auth'suz) | — | web-özgü → **sil** |
| `manage-attendance-alerts` | 777 | 0/18/3 | PDF mektup + **SMS** | `pdf-lib`+`fontkit`, **Netgsm** | koru (SMS opsiyonel) |
| `manage-bulletin-photos` | 425 | 2/9/10 | **depolama vekili** | — | koru (yerel dosya) |
| `manage-child` | 162 | 4/0/0 | ince (4 RPC) | — | doğrudan RPC |
| `manage-child-documents` | 415 | 0/9/6 | depolama vekili | — | koru |
| `manage-driver-documents` | 392 | 0/9/6 | depolama vekili | — | koru |
| `manage-fees` | 114 | 7/0/0 | ince (7 RPC) | — | doğrudan RPC |
| `manage-finance-documents` | 392 | 0/3/8 | depolama vekili | — | koru |
| `manage-guardian-documents` | 344 | 0/8/8 | depolama vekili | — | koru |
| `manage-lottery` | 333 | 5/2/0 | orta (RPC + drand tohumu) | **drand** (`_shared/beacon.ts`) | koru (tohum yerelde de üretilebilir) |
| `manage-media` | 384 | 2/8/6 | depolama vekili (sınıf medyası) | — | rol kararına bağlı |
| `manage-mfa` | 290 | 2/4/0 | GoTrue admin 4 | — | **sil** |
| `manage-payment-receipts` | 299 | 1/5/7 | depolama vekili (veli dekontu) | — | rol kararına bağlı |
| `manage-staff` | 123 | 5/1/0 | ince (davet/rol RPC'leri) | — | **sil** |
| `manage-support` | 278 | 1/2/4 | depolama vekili (destek eki) | — | **sil** |
| `platform-admin` | 1.213 | 20/1/0 | platform paneli proxy'si | Sentry API, el yazması XLSX | **sil** |
| `public-prereg` | 113 | 2/2/0 | herkese açık ön kayıt (auth'suz) | **Cloudflare Turnstile** | web-özgü → sil/dönüştür |
| `purge-storage` | 110 | 2/1/1 | ince (KVKK imha kuyruğu) | — | koru (yerel dosya silme) |
| `trial-emails` | 312 | 2/1/0 | e-posta gönderici | **Resend** | **sil** |
| `_shared` (19 dosya) | 1.378 | 4/2/2 | cors, hata kodları, magic-bytes, PDF yazıcı, Inter yazı tipi (base64), rol/oran-sınırı, redaksiyon, beacon… | `pdf-lib`, drand, Gemini, Sentry | seçmeli |

Toplam EF kodu (`_shared` hariç) 11.545 satır; **silinecek 10 EF (accept-invite, create-organization*, health, lottery-verify, manage-mfa, manage-staff, manage-support, platform-admin, public-prereg, trial-emails) = 2.791 satır (%24,2)**; kalan 16 EF = 8.754 satır (%75,8) + `_shared`. (*create-organization ilk-açılış betiği olarak işlev görür; sayımda "silinen" kümede tutuldu.)

### 3.2 Üç tasarım deseni

1. **İnce yönlendirici (8 EF: accept-invite, create-organization, health, manage-child, manage-fees, manage-staff, public-prereg, purge-storage):** CORS → JWT var mı → `body.action` → kullanıcı JWT'li `supabase-js` ile **tek RPC** → RPC'nin `raise exception 'kod'` mesajını HTTP durumuna eşle. `manage-fees` (114 satır) örnek: 7 aksiyon × (şekil kontrolü + `userClient.rpc('save_fee_plan', { p: payload })`). `teknik-mimari.md §3.1`: *"Edge Function'lar ince yönlendirme katmanıdır… iş kuralı PL/pgSQL RPC'de yaşar"*. Yerelde bu EF'ler **gereksizdir**: istemci `supabase.rpc('save_fee_plan', { p })` çağırır; yalnız `edgeErrorCode`'un okuduğu `{error:'kod'}` yerine RPC `error.message` kullanılır (yerelde kalacak ince EF'lerin çağrı yerleri: `manage-fees` 7 + `manage-child` 4 + `purge-storage` 1 = 12, 3 api dosyası).
2. **Depolama vekili (8 EF: manage-child/driver/finance/guardian-documents, -media, -bulletin-photos, -payment-receipts, -support):** `request-upload` (rol + abonelik/özellik + KVKK rıza kapısı → `createSignedUploadUrl`) → istemci dosyayı doğrudan Storage'a yükler → `finalize` (HMAC imzası kontrol edilir, dosyanın ilk 32 baytı imzalı URL + `Range` isteğiyle okunup **magic-bytes** doğrulanır, satır yazılır) → `sign-view` (imzalı okuma URL'i) → `delete`. Yol şeması `{organization_id}/children/{child_id}/{doc_type}/{uuid}.{ext}`. Yerelde bu üç adım ana süreçte tek işlemde birleşir (dosya diyaloğu → magic-bytes → yerel klasöre yaz → satır ekle); `_shared/magic-bytes.ts` ve yol-ayrıştırma mantığı olduğu gibi yeniden kullanılır.
3. **PDF/dış-servis (document-pdf, lottery-report, manage-attendance-alerts, ai-assistant, help-center, manage-lottery):** `pdf-lib` saf JavaScript'tir (Node ve tarayıcıda çalışır); yazı tipi `_shared/inter-base64.ts` içinde gömülü (dosya okuması yok). Dış servisler: Gemini (yapay zekâ), drand (kura tohumu), Netgsm (SMS) — hepsi internet + gizli anahtar ister (yerelde anahtar kullanıcıdan alınır, asla uygulamaya gömülmez).

### 3.3 Yerelde barındırma: EF kodu yeniden yazılmadan çalışır mı?

- **Deno API yüzeyi çok küçük:** `Deno.env.get` (129 kullanım), `Deno.serve` (26 `index.ts`'te 1–5 kez), `Deno.readFile` (3, hepsi yorumda: yazı tipi base64'e gömülü olduğu için gerçek kullanım 0). `EdgeRuntime` ve Deno'ya özgü başka API **yok**. Kod yalnız standart `fetch`/`Request`/`Response`/`crypto.subtle`/`AbortController` kullanıyor; `_shared/beacon.ts` "Deno'suz saf TS" diye işaretli.
- **Kanıt:** EF'lerin saf mantık modülleri zaten Node'da (vitest) koşuyor: `apps/web/tests/functions/*.test.ts` (15 dosya; ör. `takvim`, `rol-mantik`, `rate-limit-kalan`, `document-pdf-sekil`, `document-pdf-metin-paritesi`, `hukuki-surum`) ve 40 test dosyası `supabase/functions` kaynaklarını içe aktarıyor.
- **Seçenek 1 — Node uyarlayıcı (öneri):** `globalThis.Deno = { env: { get }, serve(handler) → kayıt, readFile }` kabuğu + `npm:` önekini kaldıran bir paketleme eşlemesi; her `index.ts` dinamik içe aktarılır, `Deno.serve` ile kayıt olan işleyici yerel ağ geçidindeki `/functions/v1/<ad>` yoluna bağlanır. **EF kaynak dosyalarında sıfır değişiklik.** Bağımlılık: `supabase-js@2.118.0` (aynı sürüm), `pdf-lib`, `@pdf-lib/fontkit`. ⚠ DOĞRULANMALI (spike): `npm:` önek eşlemesi, `import.meta.url`, `Response` akışları.
- **Seçenek 2 — Deno yan süreci:** EF'ler `deno run` ile olduğu gibi koşar (ek ≈ 100 MB ikili — ⚠ DOĞRULANMALI Görev D); ikinci çalışma zamanı + süreç denetimi maliyeti.
- **Seçenek 3 — doğrudan istemci/IPC:** ince 8 EF doğrudan `rpc`'ye; PDF üreticiler ana süreçte işlev olarak; depolama vekilleri tek IPC çağrısı.
- **EF → veritabanı erişimi:** EF'ler `supabase-js` kullanır (49 `createClient`; 126 `from`, 69 `rpc`); **A'da bu kod değişmez** (yerel PostgREST'e yönelir), **B ve C'de** bu 195 çağrı da yeniden bağlanmak/yazılmak zorundadır.
- **`verify_jwt=false`** olan 5 EF (accept-invite, lottery-verify, health, public-prereg, trial-emails) hepsi web-özgü.
- **Dış HTTP hedefleri** (çevrimdışı kararı için): Gemini (`generativelanguage.googleapis.com`), drand (`api.drand.sh`, `drand.cloudflare.com`), Netgsm SMS (`api.netgsm.com.tr`), Resend (`api.resend.com`), Cloudflare Turnstile, Sentry (`sentry.io`). Veritabanından dışarıya çıkış: yok.

### 3.4 `functions.invoke` yüzeyinin yerel karşılığı

İstemci sözleşmesi: `POST {url}/functions/v1/<ad>` gövdesi `{action, payload}`; başarıda `{data}`; hatada HTTP ≠ 2xx + `{error:'<kod>'}` (+ 429'da `retryAfterSec`). `supabase-js` hata durumunda `FunctionsHttpError` üretip `context`'e `Response`'u koyar → `edgeErrorCode` bunu okur. Yerel yönlendirici bu şekli korursa 94 çağrı yeri ve 42 dosya DEĞİŞMEZ.

### 3.5 `packages/shared` — yerelde yeniden kullanım

- 63 dosya, 10.161 satır, tek dış bağımlılık **`zod`** (36 import); yalnız Web Crypto (`crypto.subtle.digest`) — DOM/Node/Deno API'si yok → **olduğu gibi** hem arayüzde hem Electron ana sürecinde (Node) kullanılabilir.
- `apps/web/src`'de 318 dosya `@shared/*` kullanıyor (66 ayrı modül). **EF'ler hiçbirini içe aktarmaz** (Deno "bare-specifier" sınırı); mantık ikizleri el ile kopyalanmış ve parite testleriyle korunuyor: `redaksiyon` (üç kopya: `packages/shared`, `_shared/redaksiyon.ts`, `ai-assistant/gizle.ts`), `date-utils` ↔ `_shared/takvim.ts`, `lottery-engine`'in WebCrypto kalıbı ↔ `_shared/beacon.ts`, `document-pdf/metin.ts` ↔ `fees/health` etiketleri. EF'ler Node ana sürecine taşınırsa bu ikizler **tek kaynağa indirilebilir** (isteğe bağlı temizlik).
- **Kura ailesi** (`lottery-engine`, `lottery-shuffle`, `canonical-json`, `lottery-commitment`, `lottery-beacon`): yalnız arayüzde (herkese açık kura doğrulama sayfası + tören ekranı) kullanılır; SQL `lottery_shuffle/lottery_engine/g41_canonical_json` ile **bit-bit parite** (`supabase/tests/database/97_g41_motor.sql` sabit vektörleri `apps/web/tests/shared/lottery-engine.test.ts`'te AYNEN). Seçenek C'de SQL motorunun yerine geçebilecek kanıtlanmış TS karşılığıdır.

---

## §4 pgTAP, vitest ve e2e bağımlılıkları

### 4.1 pgTAP (`supabase/tests/database/*.sql` — 148 dosya, + `supabase/tests/veli_portali.sql`)

Toplam 149 dosya, 61.415 satır, **7.197 iddia** (`plan(N)` toplamı 7.140 + 57); `throws_ok` 128 dosyada; sistem kataloğu sorgusu (`pg_policies/pg_proc/pg_class/…`) 87 dosyada. `supabase_test_helpers` (`tests.*`) **kullanılmıyor** — testler saf pgTAP + kendi fikstürleri.

| Bağımlılık | Dosya (148 içinde) | Anlamı |
|---|---:|---|
| `insert into auth.users (…)` fikstürü | 136 (171 ifade) | Kolonlar: `instance_id, id, aud, role, email, email_confirmed_at` (162 ifade) · +`raw_user_meta_data` (8) · +`last_sign_in_at` (1) |
| `set [local] role …` | 140 (`authenticated` 139 · `anon` 35 · `service_role` 20) | rol değiştirerek RLS/GRANT sınanıyor |
| `request.jwt.claims` ayarı | 138 dosyada geçiyor (131'inde `set_config(` ile kuruluyor) | PostgREST'in yaptığını taklit ediyor — `auth.uid()` GUC'den okuyorsa kabuk gerekmez |
| `auth.mfa_factors` | 28 | MFA testleri |
| `auth.sessions` | 1 | |
| `auth.uid()` doğrudan | 6 | |
| `auth.jwt()` doğrudan | **0** | |
| `storage.*` / `storage.objects` / `storage.buckets` | 16 / 12 / 11 | kova/politika testleri |
| `cron.*` | 7 | zamanlanmış iş testleri |
| `supabase_realtime` | 1 | |
| `current_setting(` | 19 | |
| **Hiçbir Supabase-özgü bağımlılığı olmayan** | **4** (`43_role_can`, `51_kampus_koruma`, `75_g27_medya_acl`, `77_g27_search_path`) | |

Sonuç: 148 dosyanın **144'ü** (%97,3) — `veli_portali.sql` dahil 149'un 145'i — (ayrıntı: yalnız şema-özgü atıf `auth/storage/cron/jwt/realtime` 141 · rol değiştirme 140 · ikisinden biri 144 · ikisi de yok 4) `auth.users`/rol/JWT/`storage`/`cron` gibi platform nesnelerine dayanıyor; **ama yüzey çok dar** — `auth.users`'a yalnız 6–8 kolon, `auth.uid()` GUC sözleşmesi ve 3 rol. §2.3'teki kabuk bu yüzeyi eksiksiz kapatıyor; testlerin KENDİ SQL'ine dokunmak gerekmiyor. pgTAP'ın kendisini (eklenti + `pg_prove` ya da küçük bir TAP koşucusu) gömülü PG'ye kurmak ayrı iştir. ⚠ DOĞRULANMALI (Görev D / spike).

### 4.2 Konu duyarlılığı (ürün sadeleştirmesi sonrası kaç test anlamını yitirir?)

Anahtar sözcüğe göre kaba tarama (içerik, K23): `abonelik|subscription|plans|trial` **105** dosya (çoğu yalnız fikstürde `subscriptions` satırı kurduğu için — **kalıcı abonelik satırı bırakılırsa bu dosyalar değişmeden geçer**); `mfa|aal2` 46; `platform_admin|admin_*` 30; `support_*|destek` 25; `invitation|accept_invit` 15; `parent|teacher|guardian_user|current_guardian|current_teacher` 110. Bu kümelerin hiçbirine değmeyen **14 dosya**; yalnız {abonelik, mfa, platform, davet, destek} hariç tutulursa 28. → Tek kullanıcıya geçişte pgTAP'ın en az yarısı "yeniden yorumlanır/güncellenir" (rol/izolasyon testleri anlamını yitirir), ama **silinmesi/yeniden yazılması gerekenler testin kendisi değil, fikstür bildirimi** olur. ⚠ DOĞRULANMALI (Görev A/B).

### 4.3 vitest (istemci + ortak paket + EF saf mantığı)

`apps/web/tests`: **534 izlenen dosya** (üst düzey 40 · `features` 229 · `routes` 126 · `shared` 61 · `ui` 33 · `functions` 15 · `components` 14 · `lib` 9 · `hooks` 7). 101 dosya `lib/supabase`'i `vi.mock` ediyor (45 `.tsx` ekran, 56 `.ts`); 52 dosya `mockedFrom` benzeri `from()` sahtesi kuruyor; 281 dosya bir `api` modülü içe aktarıyor; 40 dosya `supabase/functions` kaynağını içe aktarıyor. → **Veri katmanı imzaları (api fonksiyonları) korunduğu sürece** bu testlerin hiçbiri değişmez; A ve B-uyumlu-çevirici bu koşulu sağlar, C sağlamaz.

### 4.4 e2e (Playwright, 36 spec, 8.811 satır + `helpers/kurulum.ts` 1.457 satır)

Birçok spec Supabase ağ geçidi yollarına doğrudan istek atıyor (`/rest/v1/rpc/<fn>`, `/rest/v1/<tablo>?…`, `/functions/v1/<ef>`, `/storage/v1/object/sign/documents/`) ve fikstürler GoTrue uçlarını kullanıyor (`/auth/v1/admin/users`, `/auth/v1/signup`, `/auth/v1/token?grant_type=password`, `/auth/v1/factors/*`) ve Mailpit'ten e-posta okuyor (13 dosya). Yerel ağ geçidi aynı yol öneklerini koruyorsa (A, B-uyumlu) PostgREST/EF tabanlı speclerin çoğu çalışır; GoTrue/MFA/e-posta/rol fikstürleri her seçenekte yeniden kurulmak zorundadır (giriş akışı kalkacağı için).

---

## §5 Üç aday yerel arka uç — kodun gerçek durumuna göre değerlendirme

### 5.0 Her seçeneğin ortak işleri (seçimden bağımsız)

1. **pg_cron yerine uygulama içi zamanlayıcı** (10 SQL işi, günlük; kaçırılanı açılışta telafi).
2. **Dosya depolama:** 9 kova → yerel klasör; 17 istemci + EF içindeki ≈67 depolama noktası. İmzalı URL ihtiyacı (`<img src>`) için yerel adres şeması gerekir (özel protokol ya da yerel HTTP).
3. **Giriş/oturum kaldırma:** 32 `auth` çağrısı, `use-session`, `guards`, MFA/Google/Turnstile/davet ekranları → sabit yerel oturum (+ isteğe bağlı uygulama kilidi: PIN/parola — Ö5).
4. **Edge Function'ların yerel karşılığı:** 16 EF (8.754 satır) korunur/dönüştürülür, 10 EF (2.791 satır) silinir.
5. **Üretimden tek seferlik veri aktarımı** (canlıda gerçek okul var): şema aynı kaldığında (A, B) `pg_dump --data-only` + `auth.users` kimliklerini kabuk tabloya taşıma; C'de 90 tablo için dönüştürme betiği. Storage nesneleri 9 kovadan indirilip yerel klasöre.
6. **Şema göçü (güncelleme):** uygulama içi migration koşucusu + güncelleme öncesi otomatik yedek + geri alma.
7. **Yedekleme/geri yükleme:** tek bilgisayar = tek hata noktası (disk arızası). A/B: `pg_dump`; C: dosya kopyası.
8. **Ürün sadeleştirmesi (Görev A/B):** tek rol, abonelik kaldırma, platform paneli, davet, MFA… Her seçenekte vardır; SQL tarafında `current_role/role_can` ve abonelik kapısı yardımcılarından tek noktalı yapılabilir (§2.6).

### 5.1 Seçenek A — Gömülü gerçek PostgreSQL + PostgREST (sidecar) + yerelde üretilen sabit JWT

**Fikir.** Üretimdeki yığının "veritabanı + PostgREST" ikilisini Windows'ta uygulamayla birlikte kuruyoruz; Supabase'in diğer parçalarını (giriş, depolama, Edge Function, Kong ağ geçidi) küçük yerel karşılıklarla değiştiriyoruz. `supabase-js` ve 354 PostgREST çağrısı (+ EF içindeki 195 çağrı) **olduğu gibi kalır**.

```
Windows masaüstü kabuğu (Electron ya da Tauri — kabuk seçimi Görev D)
 ├─ Arayüz: mevcut React uygulaması (supabase-js DEĞİŞMEDEN → createClient(http://127.0.0.1:<port>, …))
 └─ Ana süreç (Node)
     ├─ Yerel ağ geçidi — yalnız 127.0.0.1 (Supabase'in Kong'unun yerine)
     │     /rest/v1/*      ──► PostgREST (sidecar) ──► PostgreSQL 17 (sidecar, yalnız 127.0.0.1, veri klasörü kullanıcı profili altında)
     │     /functions/v1/* ──► EF işleyicileri (mevcut EF kodu + Deno kabuğu; Node içinde)
     │     /storage/v1/*   ──► yerel dosya sistemi bağdaştırıcısı  (…\dosyalar\<kova>\…)
     │     /auth/v1/*      ──► 2 uç: user, logout (sabit uzun ömürlü JWT)
     ├─ Zamanlayıcı: 10 SQL işi + açılışta telafi
     ├─ Migration koşucusu: baseline + yeni migration'lar, öncesinde otomatik yedek, sonrasında PostgREST şema tazeleme
     └─ Süreç denetçisi: postgres/postgrest başlat-durdur-izle, rastgele boş port, tek-örnek kilidi
```

**Gereken en küçük `auth.*` / platform kabuğu** (hepsi `$C/mig-platform-dosyalari.cjs`, `$C/auth-*.cjs` çıktılarına dayanıyor):

| # | Kabuk nesnesi | Kim ister | En küçük tanım |
|---|---|---|---|
| 1 | Roller `anon`, `authenticated`, `service_role`, `authenticator` | 1.386 grant/revoke ifadesi, 140 pgTAP dosyası | `create role … nologin` (`service_role` için `bypassrls`); `authenticator` PostgREST'in bağlantı rolü |
| 2 | `auth.users` tablosu | 68 FK, 22 migration (okuma), 136 pgTAP dosyası, `handle_new_user` | `instance_id, id PK, aud, role, email, email_confirmed_at, raw_user_meta_data, last_sign_in_at, created_at`. **Tek sabit kullanıcının `email_confirmed_at` DOLU olmalı** (`eposta_dogrulanmis()`) |
| 3 | `auth.uid()` | 182 fonksiyon + 20 politika | `request.jwt.claims`'in `sub`'ını döndürür |
| 4 | `auth.jwt()` | 53 fonksiyon + 31 politika (yalnız `aal`) | claims'i `jsonb` döndürür (MFA kalkınca kullanım silinir) |
| 5 | `auth.role()` | 0 | isteğe bağlı |
| 6 | `auth.mfa_factors(user_id, status)`, `auth.sessions` | 2 + 1 fonksiyon (31 politika dolaylı) | boş tablolar ya da fonksiyonlar `false` döndürecek şekilde yeniden tanımlanır |
| 7 | `storage.buckets`, `storage.objects`, `storage.foldername()` | 19 migration, 19 politika | boş kabuk tablolar (dosyalar yerel klasörde) ya da baseline'dan ayıklama |
| 8 | `cron.job`, `cron.schedule()`, `cron.unschedule()` + sahte `pg_cron` uzantısı | 11 migration, 10 iş | sahte uzantı ya da baseline'dan ayıklama; işler zamanlayıcıya |
| 9 | `realtime.send/messages/topic()`, `publication supabase_realtime` | 2 migration | ürün sadeleşince migration'lar zaten silinir |
| 10 | `pgcrypto` (`digest`, `gen_random_bytes`) — **`public` şemasında** | 12 migration, 7 fonksiyon (kura motoru dahil) | `create extension pgcrypto` |
| 11 | GUC `request.jwt.claims`, `request.headers` | PostgREST zaten set eder; ana süreç doğrudan SQL koşarken `set_config` ile kurar | — |
| 12 | Sunucu ayarları | PG ≥ 17; **`timezone='UTC'`** (Supabase varsayılanı; `current_date` kullanan işlevler için parite); `initdb` yerel ayarı `C`/UTF8 (Türkçe Windows'ta `lower('I')` tuzağı, §2.10) | `postgresql.conf` / `initdb` bayrakları — ⚠ DOĞRULANMALI (spike) |

**Yerel depolama bağdaştırıcısının yüzeyi (`storage.from().*`):** istemci 4 yöntem (`upload`, `uploadToSignedUrl`, `createSignedUrl`, `getPublicUrl`) + EF tarafı 5 yöntem (`createSignedUploadUrl`, `remove`, `list`, `download`, `info`) = **9 yöntem**, 9 kova. `supabase-js` bunları `…/storage/v1/object/…` uçlarına çevirir (repodaki kanıt: `e2e/aidat-kalemler.spec.ts` `'/storage/v1/object/sign/documents/'` isteğini bekliyor); kova kuralları (MIME beyaz listesi, boyut sınırı: 2 MB / 10 MB, tek PUBLIC kova `org-logos`) `storage.buckets` satırlarında tanımlı ve yerelde ana süreç kodunda uygulanmalı. Alternatif: HTTP taklidi yerine 17 istemci çağrı yerini + 8 depolama-vekili EF'i tek IPC çağrısına çevirmek (§3.2). Uç yolları ve imza biçimi ⚠ DOĞRULANMALI (Görev D: `storage-js`).

**Yerel `functions.invoke` yüzeyi:** 25 EF adı (§1.5); `POST /functions/v1/<ad>` gövdesi `{action, payload}`; yanıt sözleşmesi §3.4. Yerel yönlendirici `Authorization` başlığını sabit JWT ile kendisi ekler; `OPTIONS`/CORS yalnız tarayıcı kökeninden (Electron penceresi) gelen isteklere izin verir.

**AYNEN kalır / değişir (yüzde tahmini):**

| Varlık | Toplam | A'da aynen | Not |
|---|---|---|---|
| Migration | 267 (89.631 satır) | **267 (%100)** kabukla; kabuksuz yalnız 61 (%23) | 124 dosya platform atfı taşır; hepsi §2.3 kabuğunu ister; düzenleme gerekmez. Baseline ile 267 yerine tek dosya. |
| Fonksiyon | 303 (25.941 satır) | **303 (%100)** | |
| Politika / tetikleyici | 212 / 101 | **%100** | `storage.objects` (19) ve `realtime.messages` (1) politikaları ancak kabuk tablolarla |
| pgTAP | 149 (7.197) | 145'i kabukla aynen (%97,3) + 4 saf = kabukla beklenen 149/149 | pgTAP eklentisi + koşucu gömülü PG'ye kurulmalı (⚠ spike); MFA testleri (28) ürün kararıyla düşer |
| İstemci (760 `.ts/.tsx`) | | **≈%92–98 değişmez** | dokunulan: `lib/supabase.ts`, auth dikişi ≈14 dosya + `use-session/guards`, 4 ham-fetch dosyası ≈ **21 dosya (%2,8)**; EF/Storage çağrıları ağ geçidi taklidiyle DEĞİŞMEZ; IPC'ye çevrilirse +37 dosya (%7,6) |
| Edge Function | 26 (11.545 satır) | 16 EF (%75,8) mantığı aynen; 10 silinir | çalışma: Node kabuğu (Deno kabuğu) |
| `packages/shared` | 63 dosya | **%100** | |
| e2e | 36 spec | PostgREST/EF-temelli olanlar çalışır; GoTrue/MFA/e-posta fikstürleri yeniden | |

**En büyük 5 engel:**
1. **İki yerel sunucu süreci (PostgreSQL 17 + PostgREST) Windows'ta:** ikili boyutu ve açılış süresi, rastgele port (WinNAT ayrılmış port aralığı tuzağı — proje belleğinde yaşanmış sorun), antivirüs/SmartScreen, yönetici belirteciyle başlatma reddi (PG yönetici hakkıyla çalışmayı reddeder; `pg_ctl` kısıtlı belirteç kullanır — ⚠ DOĞRULANMALI Görev D), zarif kapanış, çökme sonrası kurtarma, tek-örnek kilidi, ARM64 Windows'ta x64 emülasyonu.
2. **PostgreSQL major sürüm kilidi ve güncelleme hikâyesi:** PG ≥ 17 şart (`maintain` ayrıcalığı); uygulama güncellemesi PG ikilisini değiştirirse veri klasörü uyumu (`pg_upgrade` / dump-restore) — Windows masaüstünde en riskli operasyonel nokta; şema göçü için yerleşik migration koşucusu ve güncelleme öncesi otomatik yedek şart.
3. **pg_cron yok:** 10 iş zamanlayıcıya taşınır; "bilgisayar kapalıydı" telafisi tasarlanmalı; 11 migration `cron.*` içerir (kabuk ya da baseline).
4. **Supabase API yüzeyinin yerel taklidi:** Storage (17 istemci + ≈67 EF noktası; imzalı yükleme/okuma URL'leri, `<img>` ile gösterim), Functions yönlendirme (94 çağrı yeri, hata gövdesi sözleşmesi), minimal Auth (2 uç + JWT üretimi), yol önekleri (`/rest/v1`, …). Alternatif: bu 150 çağrı yerini IPC'ye çevirmek. e2e fikstürlerinin (13 dosya) yeniden yazımı.
5. **Veri güvenliği ve yerel TCP yüzeyi:** PostgreSQL/PostgREST `127.0.0.1`'de dinler → aynı bilgisayardaki başka süreçler erişebilir (rastgele port + rastgele parola/JWT sırrı + yalnız loopback şart); veri dosyaları diskte düz metin (çocuk sağlık/TCKN; KVKK) → BitLocker önerisi ya da uygulama içi şifreleme kararı (Ö6).

**Riskler:** Windows kullanıcı hesabı kısıtları (standart kullanıcı yetkisiyle kurulum/hizmet); disk yolu uzunluğu (MAX_PATH; yol şeması `{org}/children/{child}/{tür}/{uuid}.{ext}` ≈ 130 karakter + taban klasör); elektrik kesintisi (PG WAL ile güvenli, ancak DOĞRULANMALI); yük altında EF'lerin (PDF) Node ana sürecini bloklaması (worker gerekebilir); dev/CI hâlâ Docker'lı Supabase yığınına bağlı kalır (çift ortam: parite riski).

**İş büyüklüğü: ORTA.** Gerekçe: iş mantığı (303 fonksiyon, 212 politika, 7.197 test) yeniden yazılmıyor; iş, altyapıdır: ≈12 iş paketi — (1) masaüstü kabuğu + süreç denetçisi, (2) PG paketleme + `initdb` + baseline + migration koşucusu, (3) PostgREST paketleme + JWT, (4) yerel ağ geçidi, (5) depolama bağdaştırıcısı + imzalı URL, (6) EF Node kabuğu (16 EF), (7) zamanlayıcı, (8) istemci dikişi (`lib/supabase.ts`, auth kaldırma), (9) üretim verisi aktarımı, (10) test hattı (pgTAP'ı gömülü PG'ye karşı + Electron e2e), (11) yedek/geri yükleme + güncelleme + imzalama, (12) belge. Ürün sadeleştirmesi (A/B görevleri) bunun DIŞINDA ve ayrı büyük iştir. Kalibrasyon için referans (tahmin değil): bu SQL katmanı 267 migration olarak ≈85 günde (2026-07-27 → 2026-10-20) yazıldı.

### 5.2 Seçenek B — PGlite (WASM Postgres, Electron ana sürecinde) + `supabase-js` yerine ince yerel veri katmanı

> PGlite'ın yetenekleri bu raporda ölçülemedi; aşağıdaki "kırılır/çalışır" değerlendirmeleri **kodun gerçek ihtiyaçlarına** dayanır, PGlite'ın bunları karşılayıp karşılamadığı ⚠ **DOĞRULANMALI (Görev D)**.

**Fikir.** Veritabanı süreç değil, JavaScript kütüphanesi: tek süreç, tek bağlantı, ikili sidecar yok. Ancak **PostgREST olmadığı için** `supabase-js`'in konuştuğu HTTP/PostgREST dilini çevirecek bir katman gerekir. İki biçim: (B1) `global.fetch` düzeyinde PostgREST alt-küme çevirici (istemci kodu DEĞİŞMEZ: `from/rpc` zincirleri URL sorgusuna döküldüğünden çevirici `select=…&or=(…)&order=…` dilini SQL'e çevirir); (B2) 89 veri dosyasını doğrudan SQL/IPC çağrılarına yeniden yazmak.

**Kodun PGlite'tan beklentileri** (ölçülen): PL/pgSQL (270 işlev, 25.941 satır); `jsonb` (185 işlev); **pgcrypto** (`digest/gen_random_bytes`: 7 işlev gövdesi — kura motoru dahil); ifade-düzeyi tetikleyici (23 ifade); advisory kilit (12 işlev); `FOR UPDATE SKIP LOCKED` (`claim_purge_queue`, `claim_trial_notifications`); RLS + `SET ROLE authenticated` (140 pgTAP dosyası, 212 politika); `security_invoker` görünüm; PG ≥ 17 sözdizimi (`maintain`); `Europe/Istanbul` saat dilimi veritabanı (28 işlev); `pg_cron` ihtiyacı (10 iş — PGlite tek süreçli olduğundan arka plan işçisi olmaz; zamanlayıcıya taşınır).

**Kırılan / çalışmayan şeyler:**
- **PostgREST yok** → 354 çağrı yeri (172 okuma zinciri — bunların **33'ü gömülü ilişki seçimi**, 3 `!inner`, 2 `!fkey` ipucu, 1 takma ad, 2 `(count)` toplulaştırma, 9 `count:'exact',head:true`; 20 yazma zinciri; 162 RPC) çevrilmek ya da yeniden yazılmak zorunda. Hata nesnesi `{code, message, details, hint}` şekli korunmalı (318 satır `error.message`'ı hata kodu olarak taşır; 4 satır SQLSTATE okur). `Prefer`/`Accept: application/vnd.pgrst.object+json`/`Range` başlık anlamları (single/maybeSingle/count) taklit edilmeli. RPC çevirisi görece kolay (154 ad, argümanlar adlandırılmış; dönüş `void/scalar/jsonb/table` farkı); `from()` çevirisi zor kısımdır (gömülü seçim → FK grafiği keşfi, `or=(a.ilike."%x%",and(…))` dili: 12 çağrı).
- **Çok bağlantı yok:** Eşzamanlı sorgular tek hatta sıralanır; uzun işlev (kura `lottery_engine` 1.058 satır, yıl devri 363 satır) arayüzü bekletebilir → ayrı worker/süreç.
- **Eklenti kısıtı:** yalnız PGlite'ın paketlediği eklentiler; `pgcrypto` desteği ⚠ DOĞRULANMALI; `pg_cron` yok.
- **Rol/RLS anlamı:** PGlite tek kullanıcılı modda çalışır; `SET ROLE` ve RLS destekleniyor mu ⚠ DOĞRULANMALI. Desteklenmese bile tek kullanıcıda RLS atlanıp yalnız `auth.uid()` GUC'si ile DEFINER işlevler çalıştırılabilir (RLS politikalarının büyük bölümü zaten işlev yardımcılarına dayanıyor).
- **pgTAP:** PGlite'ta pgTAP desteği ⚠ DOĞRULANMALI; yoksa testler Docker'lı PostgreSQL'de koşar (çalışma zamanı motoru ≠ test motoru riski).
- WASM bellek/başlangıç süresi, kalıcılık (dosya sistemi / IndexedDB), çökme dayanıklılığı, PG patch-sürüm gecikmesi: ⚠ DOĞRULANMALI (Görev D).

**AYNEN kalır / değişir (yüzde tahmini):**

| Varlık | B'de aynen | Not |
|---|---|---|
| Migration / fonksiyon / politika / tetikleyici | **⚠ %90–100** (PGlite uyumuna bağlı) | A ile aynı kabuk (§5.1) + `pg_cron` yok |
| pgTAP | Docker'lı PG'de ≈%97+; PGlite'ta ⚠ | |
| İstemci | **%85–95** | B1'de A ile aynı (≈%92–98), B2'de 89+4 dosya / ≈24 bin satır (%15,6) yeniden |
| Edge Function | 16 EF mantığı aynen, ama 126 `from` + 69 `rpc` çağrısı yeni veri katmanına bağlanmalı | B1 çeviricisi EF'lerin `supabase-js`'ini de besleyebilir |
| `packages/shared` | %100 | |

**En büyük 5 engel:**
1. **PostgREST-uyumlu çevirici** (B1) ya da 354 çağrı yerinin yeniden yazımı (B2): gömülü seçimler, `or=` dili, sayma/başlık anlamları, hata şekli; testi için gerçek PostgREST'e karşı karşılaştırma gerekir.
2. **PGlite uyumluluğu ⚠:** 267 migration + 303 işlev + 212 politika bu motorda hatasız ve aynı sonuçla çalışmalı; pgcrypto, `SET ROLE`, kilitler, PG 17 özellikleri, performans.
3. **Tek bağlantı/WASM sınırları:** uzun işlerin arayüzü dondurması, bellek, başlangıç süresi.
4. **Test güvenlik ağı:** pgTAP'ın PGlite'ta koşabilmesi ⚠; aksi halde iki motor.
5. **Ortak altyapı işleri** (§5.0: zamanlayıcı, depolama, EF kabuğu, oturum, veri aktarımı, güncelleme) — A'nın altyapısından yalnız "PG+PostgREST süreç yönetimi" çıkar; "çevirici + PGlite uyum" eklenir.

**Riskler:** motor olgunluğu ve tek bakımcı bağımlılığı; WASM Postgres'in gerçek PG'den davranış farkı (kayıtsız); yukarıdaki ⚠ maddelerin biri başarısız olursa B çöker (yedek yol A). ARM64 Windows'ta A'ya göre avantaj (mimariden bağımsız WASM) — ⚠ DOĞRULANMALI.

**İş büyüklüğü: BÜYÜK.** Gerekçe: A'nın altyapısının büyük kısmı + PostgREST-uyumlu çevirici (≈1.200–2.000 satır TS ve kapsamlı test; kaba kestirim) + PGlite uyum düzeltmeleri + çift motor test hattı.

### 5.3 Seçenek C — SQLite'a tam yeniden yazım

**Fikir.** Veritabanı tek bir SQLite dosyası; iş mantığı Electron ana sürecinde TypeScript servis katmanı; arayüz IPC ile konuşur.

**Kaderi belirlenen varlıklar:**

| Varlık | Kader | Neden (ölçülen) |
|---|---|---|
| 267 migration (89.631 satır) | **0% yeniden kullanılır**; şema "belirtim" olarak kullanılıp 90 tablo için yeni DDL yazılır | Postgres DDL: 323 `uuid`, 198 `timestamptz`, 19 `jsonb`, 10 dizi kolonu, 245 `check`, 260 FK, 28 kısmi indeks (SQLite bunların çoğunu doğrudan karşılamaz: tür eşlemesi + `uuid/timestamptz/jsonb` metne) |
| 303 PL/pgSQL fonksiyonu (25.941 satır) | **TS'e yeniden yazılır** | SQLite'ta PL/pgSQL yok; `LATERAL` yok (⚠ DOĞRULANMALI Görev D: sürüme bağlı; 72 oluşum/14 işlev), ifade-düzeyi tetikleyici yok (23), dizi/jsonb işleçleri farklı, `at time zone` yok (28 işlev), advisory kilit/`FOR UPDATE` yok (atomiklik JS transaction'ıyla yeniden kurulmalı), 225 `RAISE EXCEPTION` kodu istemciye akıyor |
| 212 RLS politikası, 101 tetikleyici | Politikalar **silinir**; tetikleyicilerin 17 ayrı fonksiyonu TS'e | SQLite'ta RLS yok |
| 149 pgTAP dosyası (7.197 iddia) | **0% kod olarak**; iddialar "davranış belirtimi" olarak vitest'e taşınır (rol/izolasyon iddiaları anlamsız; para/kura/KVKK iddiaları değerli) | |
| İstemci veri katmanı (89 dosya, 24.084 satır, 547 fonksiyon) | **yeniden yazılır** (IPC/servis çağrıları) | + 101 `vi.mock` testi + 36 e2e |
| EF mantığı (16 EF) | PDF üretimi (`pdf-lib`), `magic-bytes`, yol ayrıştırma, PDF metinleri gibi **saf TS** kısımlar yeniden kullanılır (≈%60–70); veri erişimi yeniden | |
| Kura motoru | TS ikizi (`packages/shared/src/lottery-*.ts`) SQL ile bit-bit parite vektörlüdür → SQL motorunun yerine konabilir | |
| `packages/shared` (63 dosya) | **%100** | |
| Arayüz bileşenleri/sayfalar | **≈%80–85** | veri katmanı ve testler dışında aynı |

**AYNEN kalır (yüzde tahmini):** SQL ≈ **%0** (kod); pgTAP ≈ **%0** (belirtim olarak ≈%35–45 değerli); İstemci ≈ **%80–85**; ortak paket %100.

**En büyük 5 engel:**
1. **303 fonksiyonu (25,9 bin satır; 37'si, 6.276 satırı kura/başvuru) yeniden yazıp yeniden doğrulamak:** para (fatura/tahsilat), KVKK imha, kura tarafsızlığı gibi yüksek riskli mantık; regresyon riski en yüksek seçenek.
2. **Güvenlik ağının kaybı:** 7.197 pgTAP iddiası kullanılamaz; yeni test stratejisi ve testlerin yazımı gerekir.
3. **SQL lehçe boşlukları** (LATERAL, ifade-düzeyi tetikleyici, dizi/jsonb, zaman dilimi, kilitler, RAISE kod sözleşmesi).
4. **547 fonksiyonluk veri katmanı + 101 mock testi + 36 e2e** IPC modeline taşınır.
5. **Üretim verisinin dönüştürülmesi** (90 tablo, tür eşleme) ve uzun süre iki kod tabanını paralel taşıma/doğrulama.

**Riskler:** davranış sapması (sessiz regresyon), uzun süre "yarım" ürün, tek-kaynak gerçeği kaybı (SQL belirtimi ile TS gerçeği ayrışır). **Artısı:** en hafif çalışma zamanı (sidecar yok, tek dosyada veri, kolay yedek, hızlı açılış, kolay güncelleme, ARM64 uyumu), ürün küçülürse (kura, finans, vb. çıkarılırsa) maliyet düşer.

**İş büyüklüğü: ÇOK BÜYÜK.** Gerekçe: SQL katmanının tamamının (303 işlev, 90 tablo, test ağı) yeniden inşası + istemci veri katmanı yeniden yazımı; referans ölçek: bu katman ≈85 günlük yoğun çok-ajanlı çalışmanın ürünü.

### 5.4 Karşılaştırma tablosu

| Ölçüt | A (gömülü PG + PostgREST) | B (PGlite) | C (SQLite) |
|---|---|---|---|
| Migration (267) | %100 (kabukla) | ⚠ %90–100 | %0 |
| Fonksiyon (303) | %100 | ⚠ %90–100 | %0 (TS'e yeniden) |
| RLS (212) / tetikleyici (101) | %100 | %100 ⚠ | %0 |
| pgTAP (149 / 7.197) | ≈%97+ koşar (kabukla) | Docker'da ≈%97+, PGlite'ta ⚠ | %0 (belirtim ≈%40) |
| İstemci | ≈%92–98 | %85–95 | ≈%80–85 |
| `supabase-js` | aynen | aynen (B1) ya da kalkar (B2) | kalkar |
| EF mantığı | 16 EF aynen, Node kabuğu | aynen + veri yeniden bağlama | saf TS ≈%60–70, gerisi yeniden |
| Yeni sidecar süreci | PostgreSQL + PostgREST | yok (WASM) | yok |
| Kurulum boyutu / açılış / bellek | en büyük ⚠ DOĞRULANMALI (Görev D) | orta ⚠ | en küçük ⚠ |
| Güncelleme/yedek karmaşıklığı | PG major sürüm göçü, `pg_dump` | dump/restore | dosya kopyası |
| En büyük belirsizlik | Windows operasyonları | PGlite uyumu | yeniden yazım kapsamı |
| **İş büyüklüğü** | **orta** | **büyük** | **çok büyük** |
| Gelişim hattı (Docker'lı Supabase CLI + CI) | korunur | korunur | terk edilir |

### 5.5 Tek kullanıcıda RLS ve `organization_id` kolonlarını KORUMANIN maliyet/faydası ("tek sabit org satırı")

**Ölçülen yaygınlık:** 90 tablonun 83'ünde `organization_id` var; 28 bileşik FK, 33 `unique(organization_id…)`, 98 indeks; 249/303 fonksiyon; 134/212 politika; istemcide 233 `orgId`-ilk-parametreli api fonksiyonu, 205 `['org', orgId, …]` önbellek anahtarı, 114 `useOrganization()` dosyası, 168 `.eq('organization_id', …)` süzgeci, 101 gövde payload'ı.

| | KORU (tek sabit organizasyon satırı, RLS açık) | SÖK (`organization_id` kaldır) | RLS'i yalnız KAPAT (BYPASSRLS) |
|---|---|---|---|
| Değişiklik büyüklüğü | **0 dosya**; ilk açılışta 1 `organizations`, 1 `organization_members`, 1 `profiles`, 1 `auth.users`, 1 `subscriptions` satırı | 83 tablo DDL, 249 fonksiyon, 212 politika, 28 bileşik FK, 233 istemci fonksiyonu, 149 pgTAP, 36 e2e | politikalar kalır ama etkisiz; `auth.uid()` DEFINER işlevler için hâlâ gerekli |
| Test güvencesi | 7.197 iddia geçerli kalır | çoğu yeniden yazılır | pgTAP RLS iddiaları anlamsızlaşır |
| Üretim verisi aktarımı | şema aynı → doğrudan | dönüştürme | doğrudan |
| Gelecek (çok bilgisayar/senkron/bulut) | kapı açık | kapanır | açık |
| Çalışma zamanı maliyeti | yerel veri hacminde (tek okul) ihmal edilebilir; ölçülmedi (⚠ spike) | kazanç yok | küçük kazanç |
| Gizli tuzak | `email_confirmed_at` boşsa tüm yetki yardımcıları boş döner; tek org UUID'si ilk açılışta üretilmeli | — | yetki hatalarını (policy) gizleyebilir |

**Hüküm:** koru. RLS tek kullanıcıda *güvenlik katmanı olarak* anlamsızdır (kullanıcı = sahip = diske erişen kişi), fakat kodun geri kalanı onu bir *sözleşme* olarak varsayıyor; söküm maliyeti çok büyük, faydası yok. Sade tutmak için: `current_role`/`role_can` tek yönetici rolünü döndürsün, abonelik kapısı yardımcıları `true` olsun (ya da kalıcı abonelik satırı), veli/öğretmen dalları ölü kod olarak kalsın ve ayrı temizlik işi olarak planlansın.

---

## §6 Öneri ve açık sorular

### 6.1 Öneri

**Birincil: Seçenek A — gömülü gerçek PostgreSQL 17 + PostgREST + yerel ağ geçidi + sabit yerel JWT**, **RLS ve `organization_id` korunarak (tek sabit organizasyon satırı)**.

Gerekçe (hepsi ölçüme dayalı):
1. **Mantığın yaşadığı yer SQL:** 303 canlı fonksiyon, 25.941 satır, 90 tablo, 212 politika, 101 tetikleyici; bunları 7.197 pgTAP iddiası koruyor. A bunların **%100'ünü** olduğu gibi taşır (kabukla); C hiçbirini taşıyamaz; B için kanıt yok (⚠).
2. **İstemci dikişi dar ve tek noktada:** `lib/supabase.ts` + ≈14 auth dosyası; 354 PostgREST çağrı yeri (ve EF içindeki 195 çağrı) değişmez; 547 fonksiyonluk veri katmanı, 101 mock testi, 36 e2e büyük ölçüde yaşar.
3. **Geliştirme hattı kesintisiz sürer:** Docker'lı Supabase CLI + CI + pgTAP aynı migration'larla çalışmaya devam eder; yerel uygulama aynı SQL'in başka bir hedefi olur.
4. **Üretim verisi** şema aynı kaldığı için `pg_dump` ile doğrudan taşınır.
5. **Belirsizlik mantıkta değil operasyonda** (Windows'ta iki sidecar süreci, güncelleme, antivirüs) — küçük bir deneyle (spike) ölçülebilir; çözülemezse B'ye geçiş yolu açık kalır, çünkü SQL aynı SQL'dir.

**Koşullu yedek: Seçenek B** — yalnız spike şunları gösterirse: PGlite 267 migration'ı (veya baseline'ı) + pgcrypto + `SET ROLE`/RLS + pgTAP alt kümesiyle hatasız çalıştırıyor VE A'nın Windows operasyonel riski kabul edilemez (kurulum boyutu, açılış süresi, antivirüs, yönetici belirteci, PG major göçü). Ek maliyet PostgREST-uyumlu çevirici.

**Önerilmez: Seçenek C** — yalnız ürün ciddi küçülürse (ör. kura + finans + sağlık çıkarsa) ve ürün sahibi "hafif çalışma zamanı"nı "mantığın yeniden yazımı + test ağının kaybı"na tercih ederse düşünülebilir.

### 6.2 Karar kapısı: 2–3 günlük teknik keşif (spike) — kapsam ve geçti/kaldı ölçütleri

> Hiçbiri bu araştırma koşusunda yapılmadı (depo salt-okunur). Aşağıdakiler *önerilen* deneylerdir; eşik değerleri ürün sahibiyle netleşir.

| # | Deney | Geçti ölçütü (öneri) |
|---|---|---|
| S1 | Windows'ta PG 17 (zip ikilileri) + `initdb` (`C`/UTF8, `timezone='UTC'`) + §2.3 kabuğu + 267 migration (ya da baseline) | hatasız; süre ve disk boyutu ölçülür; PG yönetici-olmayan kullanıcıyla başlar |
| S2 | pgTAP 149 dosyayı gömülü PG'ye karşı koş (küçük TAP koşucusu) | ≥ %95 geçer; geçmeyenler MFA/cron/storage kabuk eksiği olarak sınıflanır |
| S3 | `supabase-js` → yerel ağ geçidi → PostgREST: 10 temsilci akış (çocuk listesi [gömülü seçim], fatura listesi [`or` imleç], kura RPC'si, belge yükleme [storage], PDF [EF]) | arayüz kodu değişmeden çalışır |
| S4 | Node EF kabuğu: `document-pdf` + `manage-child-documents` + `manage-fees` | EF kaynağı SIFIR değişiklikle çalışır |
| S5 | Sabit oturum: tohumlanmış oturum + `/auth/v1/user`+`logout` taklidi | `use-session`/`guards` kodu değişmeden açılır |
| S6 | PGlite karşılaştırması: aynı migration'lar + pgTAP alt kümesi + pgcrypto/`SET ROLE`/kilit/performans | B'nin canlı kalıp kalmayacağı kararı |
| S7 | Ölçümler: açılış süresi, bellek, kurulum boyutu, kapanış/çökme sonrası kurtarma | ürün sahibinin hedefleriyle karşılaştırılır |

### 6.3 Veri/arka uç eksenine düşen iş paketleri (önerilen sıra; A için)

1. **Spike + karar** (S1–S7).
2. **Baseline + kabuk + gömülü PG + migration koşucusu + pgTAP'ın gömülü PG'ye karşı koşusu.**
3. **SQL ürün sadeleştirmesi** (Görev A/B ile): `current_role/role_can` tek rol, abonelik kapısı (`true`/kalıcı satır), platform/destek/MFA/davet fonksiyonlarının silinmesi (yeni "silici" migration'lar; mevcut dosyalara dokunmadan).
4. **Yerel ağ geçidi + sabit JWT + PostgREST + minimal auth uçları + istemci dikişi** (`lib/supabase.ts`, auth kaldırma).
5. **Depolama bağdaştırıcısı** (9 kova → klasör) **+ EF Node kabuğu** (16 EF).
6. **Zamanlayıcı** (10 SQL işi + telafi).
7. **Üretim verisi + dosya aktarımı** (tek seferlik araç).
8. **Yedek/geri yükleme, otomatik güncelleme (şema göçü + öncesi yedek), imzalama/kurulum paketi** (kabuk seçimiyle birlikte — Görev D).
9. **Test hattı:** pgTAP (gömülü PG), vitest, Electron e2e; GoTrue/MFA/e-posta fikstürlerinin tek kullanıcıya göre yeniden yazımı.

### 6.4 Ürün sahibine açık sorular (sade dille)

| # | Soru | Neden sorulur (neyi değiştirir) |
|---|---|---|
| Ö1 | **Şu an canlıda kullanılan okul verisi (öğrenci kayıtları, faturalar, fotoğraf ve belgeler dahil) yeni yerel uygulamaya taşınacak mı, yoksa boş bir uygulamayla mı başlayacağız?** | Veri aktarım aracı gerekir; şema aynı kalan seçeneklerde (A, B) kolay, C'de dönüştürme gerekir. |
| Ö2 | **Uygulama yalnız tek bir bilgisayarda mı kullanılacak? Aynı okulda ikinci bir bilgisayarda (ör. sekreter) aynı verileri görme ihtiyacı doğar mı?** | "Tek bilgisayar" varsayımı; çok bilgisayar istenirse bugünkü tasarım (veriyi paylaşma) yeniden düşünülmeli. `organization_id`'yi korumak bu kapıyı açık tutar. |
| Ö3 | **Yedeklemeyi nereye ve ne sıklıkla istersiniz (USB disk, harici disk, OneDrive/Drive klasörü)? Bilgisayar bozulursa verinin geri gelmesi ne kadar kritik?** | Tek bilgisayar = tek hata noktası; otomatik yedek ve geri yükleme tatbikatı tasarlanır. |
| Ö4 | **Kura (çekiliş) modülü yerel uygulamada da kalacak mı?** | Tek başına en büyük özellik (PL/pgSQL'in %24'ü, 13 test dosyası, ≈16,6 bin satır arayüz). Kalkarsa C'nin maliyeti belirgin düşer, A/B'de test/kod azalır. Herkese açık kura doğrulama sayfası ve internetten rastgelelik tohumu (drand) web'e özgüdür. |
| Ö5 | **Uygulama her açıldığında parola/PIN sorulsun mu?** (Tek kullanıcı, ama çocuk verisi var.) | Yerel oturum tasarımı; "uygulama kilidi" ekranı. |
| Ö6 | **Veriler diskte şifreli olmalı mı?** (Bilgisayar çalınırsa çocukların sağlık/kimlik bilgileri okunabilir; Windows BitLocker'ı kurumlar genellikle açar ama garanti değildir.) | A/B'de veri dosyaları düz; şifreleme seçeneği ayrı iş (BitLocker önerisi, ya da uygulama içi şifreleme). |
| Ö7 | **İnternet gerektiren özellikler korunacak mı: SMS (Netgsm), yapay zekâ Yardım/Asistan (Gemini), e-posta, kura için rastgelelik tohumu?** Uygulama internetsiz de eksiksiz çalışmak zorunda mı? | Bu EF'ler gizli anahtar ve internet ister; anahtarı kullanıcı kendisi girmeli (uygulamaya gömülemez). |
| Ö8 | **Veli ön kayıt formu ve halka açık kura sayfası (web'e özgü) kalkıyor mu? Yerine yazdırılabilir form/QR/Excel içe aktarma yeterli mi?** | `public-prereg`, `lottery-verify` EF'leri ve 4 ham-fetch dosyası. |
| Ö9 | **Hedef Windows sürümü ve bilgisayarlar neler (Windows 10/11; 64 bit; ARM'lı bilgisayar var mı)? Kurulum için yönetici (admin) hakkı alınabilir mi?** | PostgreSQL yalnız 64 bit; ARM'da emülasyon; yönetici hakkı sorunları. |
| Ö10 | **Güncellemeler nereden dağıtılacak ve "tek tık" güncelleme için internet bağlantısı varsayılabilir mi?** | Güncelleme kaynağı ve şema göçü (Görev D ile). |
| Ö11 | **Kurulumda örnek (demo) veri istiyor musunuz, yoksa tamamen boş mu başlasın?** | İlk-açılış betiği kapsamı. |

### 6.5 Teknik ajanlara / Görev D'ye açık sorular

- **T1** Windows için PostgreSQL 17 ikilileri (zip dağıtımı): boyut, lisans, yönetici-olmayan çalıştırma (`pg_ctl` kısıtlı belirteç), `pg_cron` Windows desteği (yoksa sahte uzantı), pgTAP kurulumu.
- **T2** PostgREST Windows ikilisi: sürüm, boyut, `db-pool`, `jwt-secret`, `server-host`, şema önbelleği tazeleme (`NOTIFY pgrst, 'reload schema'`).
- **T3** PGlite: PG sürümü, eklenti listesi (`pgcrypto`, `pgtap`?), `SET ROLE`/RLS, kalıcılık/çökme dayanıklılığı, performans, `pglite-socket` ile PostgREST uyumu, ARM64.
- **T4** Electron / Tauri: yan süreç (sidecar) yönetimi, Node ana süreci (EF kabuğu için) ve otomatik güncelleme, imzalama (SmartScreen).
- **T5** `supabase-js`: `global.fetch` ve `accessToken` seçenekleri, oturum depolama anahtarı, `storage-js` uç yolları (imzalı yükleme/okuma, liste, silme).
- **T6** SQLite (C için): `LATERAL` desteği sürümü, SQLCipher.
- **T7** Baseline üretimi: Supabase'e ait şemaları (`auth`, `storage`, `realtime`, `cron`, `extensions`) dışarıda bırakan `pg_dump` kalıbı ve doğrulama (şema karşılaştırması + pgTAP).

### 6.6 DOĞRULANMALI özeti (bu raporda ölçülemeyenler)

(Görev D) PGlite yetenekleri (pgcrypto, `SET ROLE`, RLS, pgTAP, performans, bellek, kalıcılık, PG sürümü) · gömülü PG/PostgREST Windows ikili boyutları ve yönetici-belirteç davranışı · `pg_cron` Windows desteği · Electron/Tauri yan süreç ve güncelleme · `supabase-js` `global.fetch`/`accessToken` ve `storage-js` yolları · SQLite `LATERAL`/SQLCipher · ARM64 Windows. (spike) `initdb` yerel ayarı ve `timezone='UTC'` paritesi · tohumlanmış oturum hilesi · Node EF kabuğu (`npm:` eşlemesi, `import.meta.url`) · baseline'ın 267 migration ile aynı son durumu vermesi · RLS'in yerel veri hacminde çalışma zamanı maliyeti · pgTAP'ın gömülü PG'de çalıştırılması. (Görev A/B) web/SaaS ve alan fonksiyonu sınıflaması (§2.6) · web-özgü klasör etiketleri (Ek-3) · abonelik kapısı ve tek rol stratejisi (kalıcı satır / yardımcıyı yeniden tanımlama).

---

## §7 Kanıt

> `$C` = `C:/Users/omrko/AppData/Local/Temp/claude/af73dd9badc5e586/e100b697-b721-4e56-a8cb-d048b06ab241/scratchpad/yerel-windows-arastirma/c-calisma` · komutlar depo kökünden (`cd "e:/Proje/Kayıt"`) Git Bash ile koşulur · hepsini birden: `bash $C/calistir-hepsi.sh > $C/calistir-hepsi.log` (≈5 sn; son koşu çıkışı 0; ardından `git status --porcelain` boş).

### 7.1 Komutlar

| Kimlik | Komut / yöntem | Çıktı (özet) |
|---|---|---|
| K00 | `git --no-optional-locks rev-parse HEAD` · `git --no-optional-locks status --porcelain` | `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` · boş (başta ve sonda) |
| K01 | `git --no-optional-locks ls-files -- apps/web/src \| wc -l` · `git --no-optional-locks ls-files -z -- 'apps/web/src/*.ts' 'apps/web/src/*.tsx' \| xargs -0 cat \| wc -l` · `find apps/web/src/features -mindepth 1 -maxdepth 1 -type d \| wc -l` | 762 · 153357 · 56 |
| K02 | `node $C/istemci-tara.cjs "e:/Proje/Kayıt" $C/istemci.json` ardından `node $C/dagilim.cjs` — TypeScript ayrıştırıcısı (**yalnız sözdizimi; `tsc`/derleme/emit YOK**) ile `supabase.from/rpc/functions.invoke/storage.from/auth.*/channel` çağrıları, hedef adları, zincir metotları, `select` dizeleri (sabit/şablon/`.replace`/`.join` çözümlü), `import.meta.env.*` | 760 dosya; 501 çağrı yeri (from 192 · rpc 162 · invoke 94 · storage 17 · auth 32 · realtime 4); `stray` 0 |
| K03 | `git --no-optional-locks grep -l -E "^import .* from '.*lib/supabase';" -- apps/web/src \| wc -l` · `git --no-optional-locks grep -l "@supabase/supabase-js" -- apps/web/src` | 89 · 6 (lib/supabase.ts + 5) |
| K04 | `git --no-optional-locks ls-files -z -- 'apps/web/src/*.ts' 'apps/web/src/*.tsx' \| xargs -0 cat \| tr '\n' ' ' \| grep -o -P "supabase\s*\.from\(" \| wc -l` (aynısı `\.rpc\(`, `\.functions\s*\.invoke\(`, `\.storage\s*\.from\(` için) · `git --no-optional-locks grep -h -o -E "supabase\.auth\.[a-zA-Z.]+\(" -- apps/web/src \| wc -l` | 192 · 164 (AST 162; 2 yorum) · 96 (AST 94; 2 yorum) · 18 (AST 17; 1 yorum) · 32. **Tek satırlık `grep` `from` için yanıltır (24)** çünkü biçimlendirici zinciri çok satıra böler. |
| K05 | `node $C/metot-say.cjs "e:/Proje/Kayıt"` · `node $C/pgrst-ozellik.cjs` | `or` 12/5 dosya · `in` 27/17 · `range` 1 · `single` 13 · `maybeSingle` 27 · gömülü seçim derinlik {1:23, 2:7, 3:3} · `!inner` 3 · `!fkey` 2 · `count/head` 9 |
| K06 | `node $C/api-boyut.cjs` | 89 dosya · 24.084 satır · 15.969 kod satırı · 547 export fn · src'nin %15,6'sı |
| K07 | `git --no-optional-locks grep -h -E "useQuery\(" -- 'apps/web/src/*.ts' 'apps/web/src/*.tsx' \| grep -v -E "^\s*(//\|\*\|/\*)" \| wc -l` (aynısı `useMutation\(`, `invalidateQueries\(`, `queryKey:`, `export const [a-zA-Z]+Keys = \{`) · `git --no-optional-locks grep -h -o -E "\[\s*'org'\s*,\s*[a-zA-Z.]*[oO]rg[a-zA-Z]*" -- apps/web/src \| wc -l` | 314 · 207 · 215 · 523 · 51 · 205 |
| K08 | `$C/istemci.json` içindeki `envVars` | 23 kullanım |
| K09 | `git --no-optional-locks ls-files -- apps/web/tests \| wc -l` · `git --no-optional-locks grep -l -E "vi\.mock\([^)]*lib/supabase" -- apps/web/tests \| wc -l` · `git --no-optional-locks ls-files -- 'apps/web/e2e/*.spec.ts' \| wc -l` · `cat apps/web/e2e/*.spec.ts \| wc -l` | 534 · 101 · 36 · 8811 |
| K10 | `ls supabase/migrations \| wc -l` · `cat supabase/migrations/*.sql \| wc -l` · `cat supabase/migrations/*.sql \| wc -c` | 267 · 89631 · 4335647 |
| K11 | `node $C/mig-siniflandir.cjs` (yorum ayıklayıcı + ifade bölücü: `$C/sql-lib.cjs`) | 3260 ifade; `revoke` 838 · `grant` 548 · `create policy` 347 · `drop policy` 133 · `create trigger` 103 · `create table` 93 |
| K12 | `node $C/fn-analiz.cjs` | 646 tanım ifadesi · 307 ad · 303 canlı · son durumda DEFINER 274 · 25 `drop function` · 7 `alter function` |
| K13 | `node $C/politika-tara.cjs` · `node $C/tablo-say.cjs` | 90 tablo (RLS 90) · 212 politika · 101 tetikleyici · `drop table … cascade` (çoklu ad) işlenmiş |
| K14 | `node $C/tok-say.cjs "e:/Proje/Kayıt/supabase/migrations"` (yorumsuz belirteç sayımı) | `auth.uid()` 871/178 · `auth.jwt()` 110/45 · `auth.users` 108/65 · `service_role` 365/159 · `storage.*` 141/19 · `cron.*` 34/11 · `net.*/vault/pgsodium` 0 |
| K15 | `node $C/auth-baglam.cjs` · `node $C/auth-users-kolon.cjs` · `node $C/auth-son-durum.cjs` | `auth.jwt` yalnız `aal` · `auth.users` kolonları id/email/last_sign_in_at/email_confirmed_at · son durum: uid 182 fn + 20 pol · jwt 53 fn + 31 pol |
| K16 | `grep -i -c 'security definer' supabase/migrations/*.sql \| awk -F: '{s+=$2} END{print s}'` · `grep -i -h 'security definer' supabase/migrations/*.sql \| grep -v -E '^\s*--' \| wc -l` | 718 · 591 |
| K17 | `node $C/grant-say.cjs` · `node $C/rol-bagimlilik.cjs` | grant 548/216 dosya · revoke 838/202 · `alter default privileges` 4 · `alter publication` 1 |
| K18 | `grep -h -o -E "cron\.schedule\('[a-z-]+'" supabase/migrations/*.sql \| sort -u \| wc -l` | 10 |
| K19 | `node $C/fn-sinif.cjs` · `node $C/fn-boyut.cjs` · `node $C/fn-tema-satir.cjs` · `node $C/fn-tema.cjs` · `node $C/alan-kapi.cjs` | çağıran sınıfı (154/57/17/10/14/51) · özellik profili · sezgisel tema (≈%23 web/SaaS gövde satırı; 112 fonksiyon) · alan fonksiyonlarında kapı sayımı |
| K20 | `node $C/org-kolon.cjs` · K07'nin `orgId` komutları · `git --no-optional-locks grep -l -E "useOrganization\(" -- apps/web/src \| wc -l` | 60/23/7 · 28 bileşik FK · 33 unique · 98 indeks · 114 dosya |
| K21 | `node $C/surum-ozellik.cjs` · `node $C/tur-say.cjs` | PG ≥ 17 yalnız `maintain` · egzotik eklenti yok · tür sayıları (kaba) |
| K22 | `node $C/ef-tara.cjs "e:/Proje/Kayıt" $C/ef.json` · `git --no-optional-locks grep -h -o -E "\bDeno\.[a-zA-Z.]+" -- supabase/functions \| sort \| uniq -c` · `git --no-optional-locks grep -h -o -E "from '(npm\|jsr\|https?\|node):[^']+'" -- supabase/functions \| sort \| uniq -c` | 26 EF · 20232 satır · `Deno.env.get` 129 · `Deno.serve` 47 · `npm:` supabase-js 32, pdf-lib 3, fontkit 1 |
| K23 | `node $C/pgtap-tara.cjs` · `node $C/ek-olcumler.cjs` (a, b) · `grep -h -o -E "plan\s*\(\s*[0-9]+" supabase/tests/veli_portali.sql` | 148 dosya · 7140 iddia (+57) · 136 `auth.users` fikstürü · 138 `request.jwt.claims` · 4 saf |
| K24 | `git --no-optional-locks ls-files -- packages/shared \| wc -l` · `git --no-optional-locks grep -h -o -E "from '[^./@][^']*'" -- packages/shared/src \| sort \| uniq -c` · `git --no-optional-locks grep -n -E "from '\.\./\.\./" -- supabase/functions` · `git --no-optional-locks grep -l "@shared/" -- apps/web/src \| wc -l` | 63 · yalnız `zod` (36) · boş (EF → dış içe aktarma yok) · 318 |
| K25 | `git --no-optional-locks grep -l -E "auth\.admin\|/auth/v1\|createUser\|signInWithPassword\|SERVICE_ROLE\|service_role\|mailpit" -- apps/web/e2e \| wc -l` | 13 |
| K26 | `node $C/mig-platform-dosyalari.cjs` | cron 11 · realtime 2 · storage 19 · mfa_factors/sessions 3 · herhangi platform atfı 124/267 · hiç atıf 61 |
| K27 | `grep -i -n -E "pg_net\|\bvault\b\|pgsodium\|net\.http" supabase/migrations/*.sql supabase/config.toml supabase/functions -r` | yalnız yorum satırları |
| K28 | `node $C/klasor-dagilim.cjs` | özellik klasörü başına çağrı dağılımı (Ek-3) |
| K29 | `node $C/ek-olcumler.cjs` (e) | kura: 37 fn · 6276 satır (%24,2) · 13 pgTAP |
| K30 | `node $C/ek-olcumler.cjs` (f) | 9 kova |
| K31 | `git --no-optional-locks grep -h -E "throw new Error\((error\|rpcError\|invokeError)\.message" -- apps/web/src \| wc -l` · `git --no-optional-locks grep -n -E "'(23505\|23503\|23514\|42501\|P0001\|42883\|PGRST[0-9]+)'" -- apps/web/src` · `git --no-optional-locks grep -h -E "(error\|err)\.message\.(includes\|startsWith\|match)\(" -- apps/web/src \| wc -l` | 318 (67 dosya) · 4 satır / 3 dosya · ≈226 |

### 7.2 Görev metniyle farklar

| Görev metni | Ölçülen | Not |
|---|---|---|
| `features/*` 58 klasör | **56** | K01 |
| `apps/web/tests` (48) | **534 izlenen dosya** (40'ı üst düzey; 229 `features`, 126 `routes`, 61 `shared`, 33 `ui`, 15 `functions`, 14 `components`, 9 `lib`, 7 `hooks`) | K09 |
| `apps/web/e2e` 30 spec | **36 spec** | K09 |
| 4 bucket | **9 kova** (migration'larda `insert into storage.buckets`); `teknik-mimari.md §8.5` tablosu 5 kova gösteriyor (bayat) | K30 |
| `net.http*`/`vault`/`pgsodium` "3 dosya" | **gerçek kodda 0**; 4 migration + 2 EF + `config.toml`'da yalnız yorum | K27 |
| 148 pgTAP | 148 + `supabase/tests/veli_portali.sql` = **149 dosya / 7.197 iddia** (`teknik-mimari.md §19` G116 K11 kaydıyla aynı) | K23 |
| 718 ham DEFINER | 718 ✔ → yorum olmayan 591 → **son durumda 274** | K16, K12 |
| 267 migration · 26 EF | ✔ | K10, K22 |
| Kardeş taslak `a-rol-islev-matrisi.md`: canlı politika "≈214, 91 tabloda" | **212 politika, 90 tablo** — `20260803110000_kura_sema.sql` `drop table if exists lottery_results, lottery_draws, applications cascade` çoklu-tablo düşürmesinin politika/tetikleyici etkisi işlendi; `lottery_draws` yeniden yaratılmıyor | K13 |
| Kardeş taslak `b-web-bulut-abonelik-envanteri.md` (grep, yorum dahil): supabase-js 93 dosya · 38 `auth` · 164 `rpc` · ≈196 `from` · 96 `invoke` · 20 `storage` | bu rapor (AST, yorum hariç): **89** · **32** · **162** · **192** · **94** · **17**; `rpc` (164) ve `invoke` (96) için K04'teki yorum-dahil çok-satırlı `grep` kardeş taslakla birebir aynı, farkı yalnız yorum satırları açıklar (2'şer); `from`/`auth`/`storage`/dosya farkları (196/38/20/93) büyük olasılıkla kardeş taslağın daha geniş desenlerinden gelir (ör. `supabase` kök adı olmayan `.auth.`/`.from(` eşleşmeleri) — ⚠ DOĞRULANMALI (kardeş taslağın komutuyla karşılaştırma) | K02, K04 |
| Kardeş taslak (B): `create trigger` 112 · `create policy` 369 (ham `grep`, yorum dahil) | bu rapor yorumsuz **ifade** sayar: `create trigger` 103 (+1 constraint trigger) · `create policy` 347 | K11 |

### 7.3 Yöntem sınırları ve yanılma payı

- **AST taraması** yalnız kök adı `supabase` olan çağrıları sayar; `supabase` değişkeninin başka bir ada atanması ya da parametre olarak geçirilmesi bulunmadı (`stray = 0`). `from` zincirlerinde metot sayımı doğrudan zincirle; değişkene atanmış yapıcılar (`query = query.or(…)`) için dosya-düzeyi sayım ayrıca verildi (üst sınır). 4 `select` dizesi çağırandan gelen parametre olduğundan çözülemedi (gömülü seçim sayısı 33 + ≤4).
- **SQL ayrıştırıcı** regex tabanlıdır: yorum ayıklama (dolar-tırnak ve iç içe `$metin$` dahil), ifade bölme, `create/drop function/policy/trigger/table` olaylarının sırayla işlenmesi, `drop table … cascade` çoklu ad desteği. Fonksiyon kimliği ad+argüman sayısı; canlı 303 fonksiyonun adlarının hepsi benzersiz çıktı (aşırı yükleme yok). **Doğrulama:** `admin_*` mfa-kapılı sayısı 45 = pgTAP 133 `B0`; pgTAP 149/7.197 = `teknik-mimari.md §19`; politika aritmetiği 347 − 133 − 2 = 212; tablo aritmetiği 93 `create table` → 91 benzersiz → 90 canlı (`lottery_draws` Kura v2 göçünde düşürülüp yeniden yaratılmamış).
- **Sezgisel sınıflamalar** (web/SaaS ↔ alan fonksiyonu, web-özgü klasör etiketleri, pgTAP konu taraması) ad/anahtar sözcük tabanlıdır → ⚠ DOĞRULANMALI (Görev A/B).
- **Ölçülmeyenler:** baseline şema boyutu, gömülü PG/PostgREST/PGlite boyut-hız-bellek, RLS'in tek kullanıcıda çalışma zamanı maliyeti, `initdb` yerel ayar etkisi, dış araç yetenekleri (yalnız ⚠ ile işaretlendi). Hiçbir veritabanı kurulmadı, hiçbir test koşulmadı.
- **Kalibrasyon referansı:** 267 migration `20260727214711` → `20261020130000` arası ≈85 günde yazıldı (tahmin değil, tarihçe).

---

## Ek-1 — `.from()` hedefleri (ad + çağrı yeri sayısı)

`children` 14 · `profiles` 10 · `applications` 7 · `classes` 7 · `child_contacts` 6 · `daily_bulletins` 6 · `daily_reports` 6 · `guardians` 6 · `attendance` 5 · `invoices` 5 · `organization_members` 5 · `staff_members` 5 · `child_guardians` 4 · `events` 4 · `locations` 4 · `organizations` 4 · `staff_leaves` 4 · `absence_notices` 3 · `announcement_templates` 3 · `announcements` 3 · `attendance_alerts` 3 · `class_teachers` 3 · `invitations` 3 · `lotteries` 3 · `messages` 3 · `subscriptions` 3 · `user_locations` 3 · `bulletin_reads` 2 · `consents` 2 · `kvkk_requests` 2 · `message_threads` 2 · `payment_receipts` 2 · `plans` 2 · `prereg_submissions` 2 · `support_tickets` 2 · `academic_year_rollovers` 1 · `application_class_requests` 1 · `application_family_groups` 1 · `attendance_alert_rules` 1 · `attendance_alert_templates` 1 · `bulletin_child_notes` 1 · `bulletin_photos` 1 · `bulletin_settings` 1 · `child_documents` 1 · `child_health_profiles` 1 · `class_memberships` 1 · `communication_logs` 1 · `contract_terms` 1 · `development_reports` 1 · `distributions` 1 · `document_catalog` 1 · `driver_documents` 1 · `driver_route_assignments` 1 · `expenses` 1 · `fee_adjustments` 1 · `fee_plans` 1 · `finance_items` 1 · `generated_documents` 1 · `incomes` 1 · `legal_texts` 1 · `lottery_events` 1 · `lottery_placement_events` 1 · `lottery_results` 1 · `lottery_snapshots` 1 · `lottery_unmet_requests` 1 · `media_items` 1 · `medication_logs` 1 · `organization_settings` 1 · `payments` 1 · `prereg_settings` 1 · `service_routes` 1 · `subscription_requests` 1 · `support_messages` 1 · `support_sessions` 1 · `trial_notifications` 1 · `user_legal_acceptances` 1 · `v_dashboard_stats` 1 · `v_dashboard_stats_by_location` 1

## Ek-2 — `.rpc()` ile çağrılan 154 ayrı fonksiyon

`accounting_children_list`, `add_child_contact`, `admin_bulk_change_plan`, `admin_bulk_close_support_tickets`, `admin_bulk_extend_subscription`, `admin_bulk_reject_subscription_requests`, `admin_bulk_set_org_status`, `admin_create_organization`, `admin_create_plan`, `admin_delete_plan`, `admin_end_all_support_sessions`, `admin_get_org_usage`, `admin_get_support_cooldown`, `admin_list_audit`, `admin_list_audit_actors`, `admin_list_org_invitations`, `admin_list_platform_announcements`, `admin_list_support_sessions`, `admin_list_trial_notifications`, `admin_log_export`, `admin_log_password_reset`, `admin_resend_invitation`, `admin_retry_trial_notification`, `admin_save_platform_announcement`, `admin_search_organizations`, `admin_search_subscription_requests`, `admin_set_plan_active`, `admin_start_support_session`, `admin_system_overview`, `admin_trend_series`, `admin_trial_notification_summary`, `admin_unpublish_platform_announcement`, `analytics_announcements`, `analytics_attendance`, `analytics_cards`, `analytics_children`, `analytics_communication`, `apply_academic_year_rollover`, `apply_distribution`, `archive_staff_member`, `assign_child_route`, `assign_route_driver`, `bulletin_unread_summary`, `cancel_attendance_alert`, `close_support_ticket`, `create_absence_notice`, `create_kvkk_request`, `create_parent_invitation`, `create_parent_invitations_bulk`, `create_staff_leave`, `create_subscription_request`, `decide_support_write`, `delete_bulletin`, `delete_child_contact`, `delete_document_catalog`, `delete_expense`, `delete_income`, `delete_service_route`, `devamsizlik_sayisi`, `end_support_session`, `export_organization_pii`, `get_active_platform_announcements`, `get_audit_entries`, `get_child_health_summary`, `get_child_route_info`, `get_development_stats`, `get_distribution_roster`, `get_document_compliance`, `get_drivers`, `get_finance_summary`, `get_guardian_documents`, `get_invitation_preview`, `get_missing_photo_consents`, `get_my_support_session`, `get_my_suspended_orgs`, `get_org_health_roster`, `get_org_route_child_counts`, `get_pending_counts`, `get_registration_form_data`, `get_retention_summary`, `get_rollover_roster`, `get_shared_distributions`, `get_stale_consents`, `hukuki_onay_ver`, `import_meb_event`, `import_staff`, `import_teachers_to_staff`, `link_guardian_child`, `list_my_support_sessions`, `log_communication`, `log_data_export`, `log_health_export`, `log_medication`, `log_organization_export`, `log_pii_view`, `log_prereg_health_view`, `log_staff_export`, `mark_announcements_read`, `mark_bulletin_read`, `mark_support_ticket_read`, `mark_thread_read`, `mfa_oturumlarim`, `open_support_ticket`, `promote_prereg_submission`, `publish_bulletin`, `publish_development_report`, `reject_prereg_submission`, `reply_support_ticket`, `request_child_contact`, `resend_parent_invitation`, `resolve_absence_notice`, `resolve_child_contact`, `resolve_kvkk_request`, `resolve_payment_receipt`, `resolve_staff_leave`, `reveal_driver_national_id`, `reveal_prereg_national_id`, `save_academic_year_rollover`, `save_alert_rules`, `save_alert_template`, `save_attendance`, `save_bulletin_settings`, `save_contract_terms`, `save_daily_bulletin`, `save_daily_reports`, `save_development_report`, `save_distribution`, `save_document_catalog`, `save_driver`, `save_expense`, `save_finance_item`, `save_health_profile`, `save_income`, `save_legal_text`, `save_organization_settings`, `save_prereg_settings`, `save_retention_policy`, `save_service_route`, `save_staff_member`, `search_komut_kutusu`, `send_message`, `set_child_document`, `set_consent`, `set_driver_document`, `set_driver_status`, `set_own_consent`, `share_distribution`, `soft_delete_guardian`, `transfer_child`, `unassign_route_driver`, `unlink_guardian_child`, `unread_summary`, `update_child_contact`, `update_guardian`

---

## Ek-3 — Özellik klasörüne göre çağrı yeri dağılımı (K28; sezgisel etiketleme ⚠ DOĞRULANMALI Görev A/B)

Toplam 501: **web/SaaS-özgü klasörler 99** (`platform-admin`, `platform-duyuru`, `support`, `support-session`, `subscription`, `mfa`, `kura-public`, `legal`, `auth`, `onboarding`, `routes/auth`, `mfa-gate`, `organization-suspended`, `use-platform-admin-self`; auth 24 · rpc 44 · invoke 13 · from 15 · realtime 2 · storage 1) · **rol-portalı/mesaj/özet klasörleri 69** (`parent-portal`, `teacher-portal`, `messages`, `summaries`, `privacy`, `notifications`, `reminders`; from 39 · rpc 22 · invoke 5 · realtime 2 · storage 1) · **çekirdek 333** (from 138 · rpc 96 · invoke 76 · storage 15 · auth 8). → Tek yönetici + yerel kurulumda **kalacak veri erişimi büyük olasılıkla ≈333–400 çağrı yeri** (kalan 99–168 silinir ya da başka biçime girer); B/C'de yeniden yazım ya da çeviri maliyeti bu sayıyla orantılıdır.

En yoğun klasörler (çağrı yeri): `lottery` 46 · `platform-admin` 32 · `bulletins` 25 · `parent-portal` 23 · `privacy` 19 · `children` 18 · `documents` 18 · `fees` 17 · `drivers` 15 · `mfa` 15 · `auth` 14 · `finance` 14 · `summaries` 13 · `attendance-alerts` 12 · `support` 11 · `data-export` 10 · `guardians` 10 · `announcements` 9 · `classes` 9 · `locations` 9 · `messages` 9.

