# G110 — E-posta doğrulama zorunluluğu — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT (CLAUDE.md Orkestrasyon): `fable-opus-sonnet`,
> üç koşu (A → B → C; biri kabul edilmeden sonraki başlamaz). Her koşu
> `Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})` ile ve
> `cd "e:/Proje/Kayıt"` sonrasında başlatılır. Sonnet `npm run build`, `db reset`, `test db`, docker ve
> e2e KOŞMAZ (tek istisna T7: yalnız kendi iki spec'i, §5); yalnız `apps/web` içinde `npx tsc --noEmit`
> ve hedefli `npx vitest run <dosya>`. Depo dosyaları YALNIZ Edit aracıyla değiştirilir (önce Read; CRLF
> dosyada satır sonu korunur) — TEK istisna T3 fikstür dönüşümü (K-G110-6: scratchpad betiği
> `supabase/tests/**/*.sql` dosyalarını bayt düzeyinde yazar). Yoruma ve test başlığına satır numarası
> YAZILMAZ (G107; migration atfı tam dosya adıyla serbest). Adımlar `- [ ]` kutularıyla izlenir.

**Goal:** Kendi kayıt olan kurucu e-postasını doğrulamadan uygulamaya giremesin; bu kural yerel/CI ve
canlıda aynı yapılandırmayla işlesin, panel ayarından bağımsız bir veritabanı kapısıyla güvenceye
alınsın; kayıt, giriş ve dönüş sayfası doğrulama açıkken ortaya çıkan üç çıkmaz için düzeltilsin.

**Architecture:** GoTrue `enable_confirmations` (e-posta + telefon) yerelde de açık → `signUpOwner`
sahte yanıtı (`identities: []`) `user_already_exists`'e çevirir; doğrulama bağlantısı
`/auth/callback?tur=eposta&next=/onboarding`'e iner (başarı → sihirbaz; `otp_expired` → açıklama);
`email_not_confirmed` girişi `/verify-email`'e taşır. DB: yeni DEFINER yardımcı
`public.eposta_dogrulanmis()` ve altı üyelik yardımcısında koşul (G43 K1 / G70 K3 kalıbı), pgTAP `141`
çift yönlü; 133 fikstür dosyası `email_confirmed_at` taşır, vitest bekçisi korur. e2e doğrulama
bağlantısını Mailpit'ten okur.

**Tech Stack:** React 19 + react-router 8 + @supabase/auth-js 2.110.9 + vitest + Playwright; Supabase
(Postgres 17, PL/pgSQL, pgTAP, GoTrue v2.196.0 yerel, Mailpit v1.30.2); CLI 2.116.0.

**Spec:** `docs/superpowers/specs/2026-10-15-g110-eposta-dogrulama-zorunlulugu-design.md` (Sürüm 1,
commit `75716aa2`). Bölüm numaraları (§) o belgeye aittir; yürütücü ikisini birlikte okur.

## 0. Onay kaydı

- Kullanıcı kararları (2026-10-15, birebir): K-G110-1 "Yalnız kendi kayıt olan kurucu (Recommended)" ·
  K-G110-2 "Açıkça söylensin (Recommended)" · K-G110-3 "Evet, DB kapısı da eklensin" · K-G110-4
  "Doğrudan okul kurulum sihirbazına (Recommended)" · K-G110-5 "Onaylıyorum, spec'i yaz (Recommended)" ·
  K-G110-6 "Betikle, bu işe özel istisna (Recommended)" · K-G110-7 "Onaylıyorum, planı yaz (Recommended)".
- Plan onayı (K-G110-8, 2026-10-15) — soru: "Uygulama planı hazır: docs/superpowers/plans/2026-10-15-g110-
  eposta-dogrulama-zorunlulugu.md (üç koşu: A veritabanı kapısı + fikstürler + yapılandırma, B uygulama,
  C e2e + belgeler). Onaylıyor musunuz?" — yanıt birebir: "Onayla, Koşu A'yı başlat (Recommended)".
  Seçeneğin açıklaması: koşular sırayla (A → B → C); biri kabul edilmeden sonraki başlamaz; kod yazımı
  yalnız Sonnet'lerde, denetim Opus'ta; Fable her koşu sonunda kapıları koşar, devirleri ve commit'i
  raporlar; push yok. Spec commit'i `75716aa2`, plan commit'i `dffdaf3f`. Bu kayıt her koşu kartının
  başına taşınır ("onay yok gerekçesiyle durma = bulgu").

## 1. Global Constraints

- Migration damgası dizindeki en büyük damgadan (`20261013100000`) büyük:
  `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql`. Dosya başında yalnız `--`
  satırlarıyla GERİ ALMA bloğu. Yeni `admin_*` işlevi YOK (G91 sayımı 45). Yeni işlev
  `eposta_dogrulanmis()` dörtlü revoke (`public, anon, authenticated, service_role` — yalnız DEFINER
  içi yardımcı, G40 dar duruş). Altı yardımcı `create or replace` ile yeniden kurulur, ACL'lerine
  DOKUNULMAZ (politikadan çağrılırlar; `authenticated` EXECUTE şart — G25 K2 dersi; G91'in
  `ef_rol_baglami` yeniden kuruşu emsal). `not in (select` YOK; her fonksiyonda `set search_path =
  public` (134 A1). CLAUDE.md damga satırı yeni damgaya güncellenir.
- Yerel Supabase komutları pinli `npx -y supabase@2.116.0 …`; pgTAP her zaman TEMİZ veritabanında
  (`db reset` → `test db`); e2e `npx playwright test --config=e2e/playwright.config.ts` (önizleme
  `dist/` Fable'ın build'i; Koşu C Fable Koşu B sonrası build alır).
- Görünür her metin `AUTH_METIN` üzerinden; ham `<button>` / `<input>` yok; ham hex / rastgele px /
  `dark:` yok (design-guard); `routes/auth/callback.tsx` bekleme dalındaki ham `<h1>` h1-parite-guard
  istisnasıdır (mevcut). Yeni npm paketi YOK; `.env` dosyasına dokunulmaz; prod'a hiçbir şey
  uygulanmaz; push YOK; CSP değişmez.
- Satır sonları §2 ölçümüyle aynı kalır (`git ls-files --eol`); yeni dosyalar LF; `git diff --check`
  temiz; değiştirilen her dosyada yalnız karttaki değişiklik (`git diff --numstat`; T3 için
  "izlenen 133 yol + `git status --porcelain` `??` satırları" ölçütü).
- Her sayısal grep ölçütü §2'de tabanda ölçüldü; ölçütün hedefi yorum/belge metninin kendisiyse
  "yorum satırları dahil ölçülür" diye işaretlenir. Ters bölü ya da `$` taşıyan dizgeler `grep -cF`
  ile sayılır. CR sayımı `tr -cd '\r' < dosya | wc -c` ile (`grep -c $'\r'` YASAK).
- Hiçbir mevcut test iddiası gevşetilmez; yalnız §2'de adı geçen testler planın söylediği biçimde
  güncellenir. K-G42-2 kilit testi (`register.test.tsx` "kayıtta mevcut e-posta AÇIKÇA söylenir")
  DEĞİŞMEZ ve yeşil kalır.
- Ortak sözlük (tüm koşular): sorgu parametresi `tur=eposta`; dönüş adresi
  `${window.location.origin}/auth/callback?tur=eposta&next=%2Fonboarding`; `AUTH_METIN.callback.eposta`
  anahtarları `baslik · tamamlaniyor · hataBaslik · suresiDolmus · genel`; `authHataKodu(error: unknown):
  string | null`; `dogrulamaDonusAdresi(): string`; `public.eposta_dogrulanmis()`; pgTAP `141`; e2e
  `helpers/mailpit.ts` `dogrulamaBaglantisiniBekle(email, secenek?)`, `kurulum.ts`
  `dogrulanmamisHesapAc(email, password)`; e2e e-posta deseni `e2e-dogrulama+${Date.now()}@ornek.test`.

## 1b. Review Focus (spec'in söylemediği, kullanıcıyı ısıracak beş durum — testi sahibi göreve yazıldı)

1. **`identities` alanı hiç yok** (eski GoTrue / sahte istemci): `signUpOwner` HATA FIRLATMAZ, kayıt
   başarılı sayılır — T5 test "identities alanı yoksa çözülür".
2. **`tur=eposta` ama `next` yok**: dönüş sayfası köke (`/`) gider (RequireOrg → okul yok ekranı), beyaz
   sayfa yok — T6 callback testi "next yokken köke".
3. **Aynı tarayıcıda ikinci tıklama** (oturum açık + adreste hata parçası): sayfa başarılı dalı izler,
   hata metni GÖSTERİLMEZ — T6 callback testi "authenticated + hata parçası → next".
4. **`email_not_confirmed` yolunda yan etki yok**: rol kartı seçiliyken bile giriş-rol işareti
   YAZILMAZ, "beni hatırla" e-postası YAZILMAZ — T6 login testi (sessionStorage/localStorage boş).
5. **Fikstür dönüşümünde iç parantez, dollar-quote ve VALUES içindeki yorum**: `now()` içeren demet
   (`91_g39_denetim_kullanim.sql`: 3 cümle / 7 demet) ve `lives_ok($$insert …$$)` içindeki cümle
   (`133_g91_platform_mfa_zorlamasi.sql`: 3 cümle / 5 demet) doğru dönüşür; değerler listesi içindeki `--`
   yorum satırları (parantez ve kesme işareti taşıyan: `85_g31`, `98_g41_akis_b`, `98_g41_akis_c`, `102_g45`,
   `135_g96`) atlanır — T3 kuru koşu raporu bu sayıları verir; bekçi K2 testi dollar-quote içini sayar.
   (DÜZELTME, Koşu A: planın ilk sürümü 91_g39 için "1/1" diyordu ve ilk betik yorumları atlamıyordu.)

## 2. Ölçümler (Fable, 2026-10-15, HEAD `75716aa2`)

- Tam vitest tabanı: **514 dosya / 9 538 test** yeşil (140,1 s). pgTAP tabanı: `supabase/tests/database`
  144 dosya + `supabase/tests/veli_portali.sql` → `test db` **145 dosya / 7 099 test** yeşil (2026-10-15,
  `db reset` → `test db`, 15 s; Koşu A sonrası 146 dosya). e2e spec 33 → 34 (DÜZELTME, Koşu C: taban 33 spec / 61 test, yeni spec ile 34 / 64 — plan '31 → 32' yazıyordu). Migration en büyük damga `20261013100000`.
  pgTAP en büyük numara 140 → `141`.
- `it(` tabanları: `tests/routes/verify-email.test.tsx` 10 · `register.test.tsx` 13 · `login.test.tsx`
  38 · `callback.test.tsx` 26 · `giris-sonrasi-kapi.test.tsx` 16 · `auth-h1-sozlesmesi.test.tsx` 20 ·
  `tests/features/auth-messages.test.ts` 19 · `auth-api-legal.test.ts` 3 ·
  `tests/e2e-import-zinciri-bekcisi.test.ts` 8 (K1: spec başına +1) · `tests/e2e-fikstur-deseni.test.ts` 3.
- Fikstür envanteri: `grep -rn 'insert into auth.users (' supabase/tests | grep -v ':\s*--' | wc -l` →
  **169** (133 dosya); `… | grep -vc email_confirmed_at` → **169** (hepsi eksik). Kolon biçimleri: 159 ×
  `(instance_id, id, aud, role, email)`, 8 × `(…, email, raw_user_meta_data)` (`37`, `74` ×4, `111`,
  `140` ×2), 1 × `(…, email, last_sign_in_at)` (`91_g39_denetim_kullanim.sql`, demeti `now()` içerir),
  1 × `lives_ok` dollar-quote içinde (`133_g91_platform_mfa_zorlamasi.sql`). Bir yorum satırı
  (`-- Kalıp: fikstür …`) cümle DEĞİLDİR. `supabase/tests` ağacı 145 dosya: `git ls-files --eol
  supabase/tests | awk '{print $2}' | sort | uniq -c` → **72 w/crlf, 73 w/lf** (bu dağılım korunur).
- Grep tabanları (tümü 0 ise belirtilmedi): `grep -c emailRedirectTo apps/web/src/features/auth/api.ts`
  → 1 · `grep -c identities …api.ts` → 0 · `grep -c AuthApiError …api.ts` → 0 · `grep -c
  email_not_confirmed apps/web/src/routes/auth/login.tsx` → 0 · `grep -c "'tur'"
  …callback.tsx` → 0 · `grep -c otp_expired …callback.tsx` → 0 · `grep -c "eposta: {"
  …messages.ts` → 0 · `grep -c authHataKodu …messages.ts` → 0 · `grep -c "enable_confirmations = true"
  supabase/config.toml` → 0 (`= false` → 2) · `grep -rl eposta_dogrulanmis supabase/migrations | wc -l`
  → 0 · `grep -c auth/v1/signup apps/web/e2e/helpers/kurulum.ts` → 1 · `grep -c auth/v1/admin/users
  …kurulum.ts` → 1 · `grep -c enable_confirmations …kurulum.ts` → 2 · `grep -c no-organization
  apps/web/e2e/temel-akis.spec.ts` → 5 · `grep -c enable_confirmations …temel-akis.spec.ts` → 2 ·
  `grep -rl MAILPIT apps/web/e2e | wc -l` → 0 · `grep -c G110 teknik-mimari.md` → 0 · `grep -c G110
  CLAUDE.md` → 0 · `grep -c "Confirm phone" docs/runbooks/restore.md` → 0 · `grep -c 54324
  emails/README.md` → 0 · `grep -c tur=eposta apps/web/tests/routes/callback.test.tsx` → 0 ·
  `grep -c email_not_confirmed apps/web/tests/routes/login.test.tsx` → 0 · `grep -c authHataKodu
  apps/web/tests/features/auth-messages.test.ts` → 0 · `grep -c tur=eposta
  apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` → 0.
- Satır sonları (`git ls-files --eol`, çalışma ağacı — korunur). **CRLF:** `apps/web/e2e/helpers/kurulum.ts`,
  `apps/web/e2e/temel-akis.spec.ts`, `apps/web/src/features/auth/api.ts`, `apps/web/src/features/auth/
  messages.ts`, `apps/web/src/routes/auth/login.tsx`, `apps/web/tests/features/auth-messages.test.ts`,
  `apps/web/tests/routes/login.test.tsx`, `docs/runbooks/restore.md`, `emails/README.md`,
  `supabase/tests/database/118_g70_platform_sertlestirme_crud.sql`, pgTAP'ta toplam 72 dosya,
  `supabase/config.toml` (DÜZELTME, Koşu A bulgusu: ölçüm anında LF'ydi; Fable'ın GoTrue ölçümü sonrası
  `git checkout -- supabase/config.toml` geri alması `core.autocrlf=true` ile dosyayı CRLF'ye çevirdi — Koşu A
  başlarken 486/486 CRLF, T4 sonrası 494/494; depo nesnesi LF). **LF:**
  `CLAUDE.md`, `teknik-mimari.md`, `apps/web/src/routes/auth/callback.tsx`,
  `apps/web/tests/routes/callback.test.tsx`, `auth-h1-sozlesmesi.test.tsx`, `register.test.tsx`,
  `verify-email.test.tsx`, `apps/web/tests/features/auth-api-legal.test.ts`, `apps/web/tests/
  e2e-import-zinciri-bekcisi.test.ts`, `e2e-fikstur-deseni.test.ts`, `migration-not-in-guard.test.ts`,
  `apps/web/e2e/helpers/fikstur-deseni.ts`, `apps/web/e2e/global-teardown.ts`, üç kaynak migration
  (`20260901100000_g43_askiya_alma.sql`, `20260920100000_g70_platform_sertlestirme_crud.sql`,
  `20260924170000_g91_platform_mfa_zorlamasi.sql`), `supabase/tests/database/66_mfa_aal_politika.sql`,
  `90_g38_destek_oturumu.sql`, `140_g108_hukuki_onay_oturum.sql`.
- Kaynak gövde konumları (migration atfı tam adla serbest): `current_org_ids`
  `20260901100000_g43_askiya_alma.sql:26-43`; `current_role` `20260901100000_g43_askiya_alma.sql:49-70`
  (dosya 162 satır); `ef_rol_baglami` `20260924170000_g91_platform_mfa_zorlamasi.sql:1968-2032` (dosya
  2032 satır); `current_guardian_child_ids` `20260920100000_g70_platform_sertlestirme_crud.sql:53-65`,
  `current_teacher_class_ids` `:67-78`, `current_teacher_child_ids` `:80-90` (dosya 1117 satır).
- GoTrue ölçümleri (spec §2.2): doğrulanmamış giriş 400 `email_not_confirmed`; mevcut DOĞRULANMIŞ
  e-postayla kayıt → iki onay açıkken 200 + `identities: []` (`role: ""`, e-posta gitmez), yalnız biri
  açıkken 422 `user_already_exists`; kullanılmış bağlantı → `#error=access_denied&error_code=otp_expired`;
  `redirect_to` sorgu dahil korunur; yerel `GOTRUE_RATE_LIMIT_EMAIL_SENT=360000`, `max_frequency=1s`.
- Kalıplar (Sonnet'ler okur): `supabase/migrations/20260817110000_g25_mfa_aal_politika.sql` (DEFINER
  yardımcı + revoke kalıbı, K2 dersi); `20260920100000_g70_platform_sertlestirme_crud.sql` başlığı
  (GERİ ALMA bloğu biçimi); `supabase/tests/database/118_g70_platform_sertlestirme_crud.sql` (Bölüm A
  çift yönlü `results_eq`, K4 pozitif/negatif eşleri, `reset role` + boş claims), `133_g91_platform_
  mfa_zorlamasi.sql` (`auth.mfa_factors` verified fikstürü + `is_platform_admin` bayrağı, aal2 claim),
  `90_g38_destek_oturumu.sql` (`support_sessions` 12 kolonlu insert), `02_domain_core.sql` (org/sınıf/
  çocuk/veli fikstürü, 4 argümanlı `throws_ok`), `95_g40_grant_paritesi.sql` (`aclexplode` PUBLIC
  ölçümü); `apps/web/tests/migration-not-in-guard.test.ts` (`import.meta.glob` ham SQL taraması,
  `yorumsuz`); `apps/web/tests/features/auth-api-google.test.ts` (`@vitest-environment jsdom`
  docblock'u, supabase mock'u); `apps/web/tests/features/auth-api-legal.test.ts` (`signUpOwner` çağrı
  gövdesi iddiası); `apps/web/tests/routes/callback.test.tsx` (`useSession` mock'u, `kur(next)`,
  `replaceState` ile hash kurma, `METIN` sözleşme sabitleri); `apps/web/tests/routes/login.test.tsx`
  (`renderLogin`, `doldurVeGonder`, `fakeAuthApiError`); `apps/web/e2e/helpers/kurulum.ts`
  (`platformYetkilisiKur` yönetici API kalıbı, `girisYap`, `hataMetni`); `apps/web/e2e/davet-giris.spec.ts`
  (`sifreAlani`, locator kapsamı); `apps/web/e2e/helpers/fikstur-deseni.ts` (`E2E_EPOSTA_DESENI`).

## 3. Koşu A — veritabanı kapısı, fikstürler, yapılandırma

### T1 — Migration `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql` (Sonnet-A)

**Files:** Create: `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql` (LF).

**Interfaces (produces):** `public.eposta_dogrulanmis() returns boolean` (DEFINER, STABLE,
`search_path=public`; EXECUTE hiçbir API rolünde yok) · altı yardımcının imzaları DEĞİŞMEZ, gövdeleri
koşulu taşır.

- [ ] **Adım 1 — başlık + GERİ ALMA** (yalnız `--` satırları): G110, spec §5.2 ve D3 gerekçesi (tek nokta,
  fail-closed; GoTrue tek kapı, bu ikinci güvence); kapı DIŞI yollar D4 (kullanıcının kendi `profiles`
  / `user_legal_acceptances` satırı, `get_my_suspended_orgs`, `mfa_oturumlarim`, `admin_*` RPC'leri —
  bayrak elle, MFA'lı); GERİ ALMA sırası: (1) altı yardımcı kaynak migration'larındaki gövdeleriyle
  yeniden kurulur — `20260901100000_g43_askiya_alma.sql:26-43` (`current_org_ids`), `:49-70`
  (`current_role`), `20260924170000_g91_platform_mfa_zorlamasi.sql:1968-2032` (`ef_rol_baglami`),
  `20260920100000_g70_platform_sertlestirme_crud.sql:53-65`, `:67-78`, `:80-90` (üç org-agnostik
  yardımcı); (2) `drop function if exists public.eposta_dogrulanmis();`. ACL notu: altı yardımcının
  ACL'si `create or replace` ile korunur, bu migration onlara revoke/grant YAZMAZ (politikadan çağrılan
  fonksiyona `authenticated` EXECUTE şart — G25 K2; G91 emsali).
- [ ] **Adım 2 — yardımcı işlev + dörtlü revoke:**

```sql
-- ════════════════════════════════════════════════════════════════════
-- 1. eposta_dogrulanmis() — çağıranın (auth.uid()) e-postası doğrulanmış mı.
--    `authenticated` rolünün auth.users SELECT'i YOKTUR (G25 K2 dersi) → DEFINER;
--    `(select auth.uid())` initplan sarmalayıcısı. Yalnız altı DEFINER yardımcı
--    çağırır (sahip postgres → EXECUTE örtük); API rollerine EXECUTE verilmez.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.eposta_dogrulanmis()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from auth.users u
     where u.id = (select auth.uid())
       and u.email_confirmed_at is not null
  );
$$;
comment on function public.eposta_dogrulanmis() is 'G110 — cagiranin e-postasi dogrulanmis mi (auth.users.email_confirmed_at). Yalniz uyelik yardimcilarinin icinden cagrilir; API rollerine EXECUTE yok.';
revoke all on function public.eposta_dogrulanmis() from public, anon, authenticated, service_role;
```

- [ ] **Adım 3 — `current_org_ids()`** (G43 gövdesi BİREBİR + iki `-- G110` satırı):

```sql
create or replace function public.current_org_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select m.organization_id
  from organization_members m
  join organizations o on o.id = m.organization_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and o.status = 'active'          -- G43 K1: aktif olmayan okul üyelikten düşer
    and (select public.eposta_dogrulanmis())   -- G110: doğrulanmamış e-posta üyelikten düşer
  union
  select s.organization_id
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid())
    and (select public.eposta_dogrulanmis());  -- G110: destek dalı da kapıyı taşır
$$;
```

- [ ] **Adım 4 — `current_role(org)`** (G43 gövdesi BİREBİR + iki `-- G110` satırı):

```sql
create or replace function public.current_role(org uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select m.role
       from organization_members m
      where m.user_id = auth.uid()
        and m.organization_id = org
        and m.status = 'active'
        and exists (select 1 from organizations o
                     where o.id = org and o.status = 'active')  -- G43 K1
        and (select public.eposta_dogrulanmis())                 -- G110
      limit 1),
    (select 'owner'
       from support_sessions s
      where s.admin_id = auth.uid()
        and s.organization_id = org
        and s.ended_at is null
        and s.expires_at > now()
        and (select p.is_platform_admin from profiles p where p.id = auth.uid())
        and (select public.eposta_dogrulanmis())                 -- G110
      limit 1));
$$;
```

- [ ] **Adım 5 — `ef_rol_baglami(p_org)`** (G91 gövdesi BİREBİR; MFA kapısı bloğundan hemen SONRA,
  üyelik sorgusundan ÖNCE yeni blok):

```sql
create or replace function public.ef_rol_baglami(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_salt boolean;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- MFA kapısı (mimar kararı, G38): bu fonksiyon DEFINER olduğu için
  -- mfa_aal2_kapisi RESTRICTIVE politikasına TABİ DEĞİLDİR; EF'ler eskiden rolü
  -- userClient'la RLS üzerinden okuduğundan aal1 + doğrulanmış-faktörlü kullanıcı
  -- "dolaylı" bir aal2 kapısına takılıyordu. Aynı koşul burada AÇIKÇA tekrarlanır
  -- (20260817110000_g25_mfa_aal_politika.sql:113-115 ile BİREBİR — `(select …)`
  -- initplan sarmalayıcısı dahil) — sağlanmazsa rol YOK döner (fail-closed;
  -- EF'ler mevcut yetkisiz dalına düşer).
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
  end if;

  -- G110 — e-posta doğrulama kapısı (tek nokta, fail-closed): doğrulanmamış
  -- hesaba ne üyelik ne destek rolü verilir; EF'ler mevcut yetkisiz dalına düşer.
  if not (select public.eposta_dogrulanmis()) then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
  end if;

  select m.role into v_role
  from organization_members m
  where m.user_id = auth.uid()
    and m.organization_id = p_org
    and m.status = 'active'
    and exists (select 1 from organizations o where o.id = p_org and o.status = 'active')  -- G43 K1
  limit 1;

  if v_role is not null then
    return jsonb_build_object('role', v_role, 'kaynak', 'uyelik', 'salt_okuma', false);
  end if;

  -- G91 E4 — destek oturumu dalı STRICT: bayraklı hesap aal1'de destek rolü
  -- ALMAZ (yukarıdaki gevşek kapı üyelik dalı için aynen kalır — okul
  -- kullanıcısına MFA dayatılmaz, G32). E1 sonrası bayraklı hesap her zaman
  -- faktörlü olduğundan davranış bugünkü gevşek kapıyla özdeştir; derinlemesine savunma.
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
  end if;

  select (s.write_decision is distinct from 'approved') into v_salt
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.organization_id = p_org
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid())
  limit 1;

  if found then
    -- coalesce savunma satırı: salt_okuma ASLA null dönmez.
    return jsonb_build_object('role', 'owner', 'kaynak', 'destek',
                              'salt_okuma', coalesce(v_salt, true));
  end if;

  return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
end;
$$;
```

- [ ] **Adım 6 — üç org-agnostik yardımcı** (G70 gövdeleri BİREBİR + `-- G110` satırı):

```sql
create or replace function public.current_guardian_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select cg.child_id from child_guardians cg
  join guardians g on g.id = cg.guardian_id
  join children c on c.id = cg.child_id
  join organizations o on o.id = c.organization_id and o.status = 'active'
  where g.user_id = auth.uid() and g.deleted_at is null
    and (select public.eposta_dogrulanmis());  -- G110
$$;

create or replace function public.current_teacher_class_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select ct.class_id from class_teachers ct
  join classes k on k.id = ct.class_id
  join organizations o on o.id = k.organization_id and o.status = 'active'
  where ct.user_id = auth.uid()
    and (select public.eposta_dogrulanmis());  -- G110
$$;

create or replace function public.current_teacher_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id from children c
  join organizations o on o.id = c.organization_id and o.status = 'active'
  where c.class_id in (select ct.class_id from class_teachers ct where ct.user_id = auth.uid())
    and (select public.eposta_dogrulanmis());  -- G110
$$;
```

- [ ] **Adım 7 — kanıt:** `grep -c "^/\*" <dosya>` → 0; `grep -c "not in (select" <dosya>` → 0;
  `grep -cF "(select public.eposta_dogrulanmis())" <dosya>` → **8** (2 + 2 + 1 + 3); `grep -c "revoke all
  on function" <dosya>` → 1; `grep -c "grant " <dosya>` → 0; `grep -c "create or replace function"
  <dosya>` → 7; `tr -cd '\r' < <dosya> | wc -c` → 0. Veritabanı Sonnet tarafından KOŞULMAZ; denetçi
  `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` koşar (T2 ve T3 ile birlikte).

### T2 — pgTAP `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql` (Sonnet-A)

**Files:** Create: `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql` (LF; iskelet
`118_g70_platform_sertlestirme_crud.sql`: `begin; create extension if not exists pgtap with schema
extensions; select plan(N); reset role; select set_config('request.jwt.claims','',true); … select *
from finish(); rollback;`).

**Consumes:** T1 (`eposta_dogrulanmis()` ve altı yardımcı). Fikstür bu dosyada `email_confirmed_at`
kolonunu YAZAR (G110 fikstür kuralı; T3 bekçisi bu dosyayı da tarar).

- [ ] **Adım 1 — başlık yorumu:** kaynak (spec §5.3), K4 kuralı (her negatifin pozitif eşi aynı
  dosyada), fikstür kimlikleri (aşağıda), kimlik makrosu (`set local role authenticated` +
  `request.jwt.claims` `sub`/`role`[/`aal`]; postgres'e dönüşte `reset role` + boş claims).
- [ ] **Adım 2 — fikstür** (hepsi postgres olarak, `plan(N)` satırından sonra):

```sql
-- Beş hesap, HEPSİ doğrulanmış (G110 fikstür kuralı)
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa110-0000-0000-0000-000000000001','authenticated','authenticated','owner-a110@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaa110-0000-0000-0000-000000000002','authenticated','authenticated','teacher-a110@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaa110-0000-0000-0000-000000000003','authenticated','authenticated','parent-a110@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaa110-0000-0000-0000-000000000004','authenticated','authenticated','owner-b110@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaa110-0000-0000-0000-000000000005','authenticated','authenticated','platform-110@test.local', now());
-- U5 platform yetkilisi: önce doğrulanmış TOTP faktörü (G91 protect_platform_admin_flag), sonra bayrak
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('aaaaa110-1010-0000-0000-000000000005','aaaaa110-0000-0000-0000-000000000005',
        'Test TOTP 110','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-110');
update profiles set is_platform_admin = true where id = 'aaaaa110-0000-0000-0000-000000000005';

insert into organizations (id, name, slug) values
  ('11010101-1010-1010-1010-101010101011','Okul A110','okul-a110-test'),
  ('11020202-2020-2020-2020-202020202021','Okul B110','okul-b110-test');
insert into organization_members (organization_id, user_id, role) values
  ('11010101-1010-1010-1010-101010101011','aaaaa110-0000-0000-0000-000000000001','owner'),
  ('11010101-1010-1010-1010-101010101011','aaaaa110-0000-0000-0000-000000000002','teacher'),
  ('11010101-1010-1010-1010-101010101011','aaaaa110-0000-0000-0000-000000000003','parent'),
  ('11020202-2020-2020-2020-202020202021','aaaaa110-0000-0000-0000-000000000004','owner');
insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('11010101-1010-1010-1010-101010101011','trial','trialing', now() + interval '30 days'),
  ('11020202-2020-2020-2020-202020202021','trial','trialing', now() + interval '30 days');
insert into classes (id, organization_id, name, academic_year) values
  ('11030101-0000-0000-0000-000000000001','11010101-1010-1010-1010-101010101011','Papatya','2026-2027'),
  ('11030101-0000-0000-0000-000000000002','11010101-1010-1010-1010-101010101011','Lale','2026-2027'),
  ('11030202-0000-0000-0000-000000000003','11020202-2020-2020-2020-202020202021','Menekşe','2026-2027');
insert into class_teachers (organization_id, class_id, user_id) values
  ('11010101-1010-1010-1010-101010101011','11030101-0000-0000-0000-000000000001','aaaaa110-0000-0000-0000-000000000002');
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('11040101-0000-0000-0000-000000000001','11010101-1010-1010-1010-101010101011','11030101-0000-0000-0000-000000000001','Ali','A110','2022-01-01'),
  ('11040101-0000-0000-0000-000000000002','11010101-1010-1010-1010-101010101011','11030101-0000-0000-0000-000000000002','Ayşe','A110','2022-02-02'),
  ('11040202-0000-0000-0000-000000000003','11020202-2020-2020-2020-202020202021','11030202-0000-0000-0000-000000000003','Bora','B110','2022-03-03');
insert into guardians (id, organization_id, user_id, full_name, phone) values
  ('11050101-0000-0000-0000-000000000001','11010101-1010-1010-1010-101010101011','aaaaa110-0000-0000-0000-000000000003','Veli A110','05550000110');
insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('11010101-1010-1010-1010-101010101011','11040101-0000-0000-0000-000000000001','11050101-0000-0000-0000-000000000001','anne');
insert into support_sessions
  (id, organization_id, admin_id, started_at, expires_at, ended_at, ended_by,
   write_requested, write_decision, write_decided_at, write_decided_by, reason) values
  ('11060101-0000-0000-0000-000000000001','11010101-1010-1010-1010-101010101011',
   'aaaaa110-0000-0000-0000-000000000005', now(), now() + interval '2 hours',
   null, null, false, null, null, null, 'G110 fikstur oturumu');
```

- [ ] **Adım 3 — Bölüm A (yardımcı, postgres rolüyle, 12 iddia):** claims U1 →
  `has_function('public','eposta_dogrulanmis','{}'::name[], …)`; `prosecdef` true; `provolatile = 's'`;
  `'search_path=public' = any(proconfig)`; `has_function_privilege('anon' | 'authenticated' |
  'service_role', 'public.eposta_dogrulanmis()', 'EXECUTE')` üçü false; PUBLIC: `(select count(*) from
  pg_proc p cross join lateral aclexplode(p.proacl) a where p.proname = 'eposta_dogrulanmis' and
  p.pronamespace = 'public'::regnamespace and a.grantee = 0)` = `0::bigint`; `is(public.
  eposta_dogrulanmis(), true)`; `update auth.users set email_confirmed_at = null where id = U1` → false;
  geri `now()` → true; boş claims → false.
- [ ] **Adım 4 — Bölüm B (altı yardımcı çift yönlü, authenticated rolüyle, 19 iddia):** pozitif —
  U1: `results_eq($$select * from public.current_org_ids()$$, $$values ('11010101-1010-1010-1010-
  101010101011'::uuid)$$)`, `is(public.current_role(A), 'owner')`, `is((public.ef_rol_baglami(A))->>'role',
  'owner')`; U2: `current_teacher_class_ids()` = {Papatya}, `current_teacher_child_ids()` = {Ali}; U3:
  `current_guardian_child_ids()` = {Ali}. Negatif — postgres: `update auth.users set email_confirmed_at =
  null where id in (U1, U2, U3)`; sonra authenticated U1: `is_empty(current_org_ids)`,
  `is(current_role(A), null)`, `is(ef_rol_baglami(A)->>'role', null)`, `is(ef_rol_baglami(A)->>
  'salt_okuma', 'false')`; U2 iki `is_empty`; U3 `is_empty`. Geri — postgres `now()` ile doldur; altı
  pozitif iddia `results_eq`/`is` ile AYNEN tekrar.
- [ ] **Adım 5 — Bölüm C (politika etkisi, 6 iddia):** authenticated U1 doğrulanmış: `results_eq($$select
  count(*)::int from children$$, array[2])`, `classes` 2, `organization_members` 3; alan boş: 0 / 0 /
  0; geri doldur (iddiasız).
- [ ] **Adım 6 — Bölüm D (RPC bekçisi, 3 iddia):** U1 alan boş, authenticated: `throws_ok($$select
  public.create_staff_invitation('11010101-1010-1010-1010-101010101011', 'yeni110@test.local',
  'teacher')$$, 'P0001', 'yetkisiz', 'D1: …')`; geri doldur, authenticated: aynı çağrı `lives_ok`;
  postgres: `is((select count(*) from invitations where organization_id = A and email =
  'yeni110@test.local'), 1::bigint)`.
- [ ] **Adım 7 — Bölüm E (destek dalı, 3 iddia):** authenticated U5 claims `{"sub":"aaaaa110-0000-0000-
  0000-000000000005","role":"authenticated","aal":"aal2"}`: `results_eq(current_org_ids, {A})`; postgres
  U5 alan boş → authenticated U5 `is_empty`; geri doldur → `results_eq` {A}.
- [ ] **Adım 8 — Bölüm F (2 iddia):** authenticated U1 doğrulanmış: `is_empty($$select id from children
  where organization_id = '11020202-2020-2020-2020-202020202021'$$)` (kapı genişletmez); postgres:
  `is((select count(*) from auth.users where id in (U1..U5) and email_confirmed_at is not null),
  5::bigint)` (fikstür sigortası).
- [ ] **Adım 9 — `plan(N)` ve kanıt:** N = iddia sayısı (≈ 45); kanıt `grep -c "^select \(ok\|is\|isnt\|
  throws_ok\|lives_ok\|has_function\|is_empty\|results_eq\)(" <dosya>` = N; `grep -c
  "email_confirmed_at" <dosya>` ≥ 8; `tr -cd '\r' < <dosya> | wc -c` → 0. Açıklama dizgelerinde
  Türkçe karakter kullanılmaz (118 kalıbı: `dogrulanmis`, `bos`).

### T3 — Fikstür dönüşümü (169 cümle / 133 dosya) + vitest bekçisi (Sonnet-B)

**Files:** Create: `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts` (LF, `node` projesi);
Modify (betikle, K-G110-6): `supabase/tests/**/*.sql` içinde `insert into auth.users (` cümlesi
taşıyan 133 dosya (satır sonları dosya dosya korunur: 72 CRLF / 73 LF dağılımı değişmez). Scratchpad:
`fikstur-eposta.mjs` (depoya GİRMEZ).

**Interfaces (produces):** fikstür kuralı — her `insert into auth.users (…) values` kolon listesi
`email_confirmed_at`, her demet son değer `now()`.

- [ ] **Adım 1 — bekçi testini yaz (önce KIRMIZI):**

```ts
// apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts — G110 Koşu A T3.
// pgTAP fikstürlerindeki HER `insert into auth.users (…)` kolon listesi
// `email_confirmed_at` taşımalı: G110 DB kapısı (`eposta_dogrulanmis()`) doğrulanmamış
// hesabı üyelikten düşürür; kolonu eksik bir fikstür kullanıcısı pozitif iddiaları
// kırar ama NEGATİF iddiaları (`is_empty`, "B'nin verisini göremez") boş kümeden
// "sahte yeşil" geçirir — bu bekçi o sessiz boşluğu kapatır (spec D5).
// Tarama `migration-not-in-guard.test.ts` ile AYNI ilke: ham SQL metni, `--` yorum
// satırları atılır, hiçbir SQL çalıştırılmaz; dollar-quote (`$$…$$`) içindeki
// cümle de sayılır (133_g91'deki lives_ok kalıbı).
import { describe, it, expect } from 'vitest';

const KAYNAKLAR = import.meta.glob('../../../supabase/tests/**/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

const EKLEME_DESENI = /insert\s+into\s+auth\.users\s*\(([^)]*)\)/gi;

function yorumsuz(sql: string): string {
  return sql.split('\n').filter((s) => !s.trimStart().startsWith('--')).join('\n');
}
function eklemeler(sql: string): RegExpMatchArray[] {
  return [...yorumsuz(sql).matchAll(EKLEME_DESENI)];
}
function eksikKolonluEklemeler(sql: string): string[] {
  return eklemeler(sql).filter((m) => !/email_confirmed_at/i.test(m[1])).map((m) => m[0]);
}

describe('pgTAP fikstür bekçisi — auth.users eklemesi email_confirmed_at taşır (G110)', () => {
  it('fikstür dosyaları bulunuyor ve ekleme sayısı ≥ 169 (kör-tarama sigortası)', () => {
    expect(Object.keys(KAYNAKLAR).length).toBeGreaterThanOrEqual(145);
    const toplam = Object.values(KAYNAKLAR).reduce((t, sql) => t + eklemeler(sql).length, 0);
    expect(toplam).toBeGreaterThanOrEqual(169);
  });
  it('hiçbir auth.users eklemesi email_confirmed_at kolonunu atlamaz', () => {
    const ihlal = Object.entries(KAYNAKLAR).flatMap(([yol, sql]) =>
      eksikKolonluEklemeler(sql).map((c) => `${yol.split('/').pop()}: ${c.slice(0, 70)}`),
    );
    expect(ihlal).toEqual([]);
  });
  it('K2: kolonu eksik sentetik ekleme ihlal sayılır; yorum satırı sayılmaz; dollar-quote içi sayılır', () => {
    const sentetik = [
      '-- insert into auth.users (instance_id, id, aud, role, email) values',
      "insert into auth.users (instance_id, id, aud, role, email) values ('x');",
      "select lives_ok($$insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values ('y')$$, 'z');",
    ].join('\n');
    expect(eksikKolonluEklemeler(sentetik)).toHaveLength(1);
    expect(eklemeler(sentetik)).toHaveLength(2);
  });
});
```

- [ ] **Adım 2 — kırmızıyı gör:** `npx vitest run tests/pgtap-fikstur-eposta-bekcisi.test.ts` → ikinci
  test 169 ihlalle KIRMIZI, birinci ve üçüncü yeşil (kanıt: çıktıdaki ihlal sayısı).
- [ ] **Adım 3 — dönüştürme betiği (scratchpad, Write ile).** DÜZELTME (Koşu A, bölme Opus'u): planın ilk
  betiği VALUES listesi içindeki `--` yorum satırlarını atlamıyordu (yorumdaki parantezi demet, kesme işaretini
  dize sanıyordu); deponun kopyasında beş dosyada (`85_g31`, `98_g41_akis_b`, `98_g41_akis_c`, `102_g45`,
  `135_g96`) son demetler `now()` almıyor, dokuz yorum satırı bozuluyordu. Kullanılan ve kabul edilen sürüm
  aşağıdadır (yorum atlama + 133/169 sayı bekçisi + 141 bekçisi + bayt yedeği):

```js
// fikstur-eposta.mjs — G110 Koşu A T3 (K-G110-6, depoya GİRMEZ).
// Kullanım: node fikstur-eposta.mjs --kok "<depo kökü>" [--uygula --yedek "<scratchpad>/yedek"]
// --uygula verilmezse yalnız rapor (kuru koşu). Dosyalar latin1 ile okunup yazılır:
// her bayt bir karaktere birebir eşlenir, satır sonları (CRLF/LF) ve BOM aynen kalır;
// eklenen metin yalnız ASCII'dir. Değerler taramasında SQL yorumları (`--` satır sonuna
// dek, `/* … */`) ATLANIR: değerler listesi içindeki yorum satırlarındaki parantez ve
// kesme işareti demet / dize sanılmaz (plan v1 betiği beş dosyada demet kaçırıyordu).
// Yazmadan önce: toplam dosya 133 ve cümle 169 değilse ya da listede 141_g110 varsa
// HİÇBİR dosya yazılmaz. --uygula her dosyanın özgün baytlarını --yedek altına kopyalar.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

const argv = process.argv.slice(2);
const deger = (ad) => { const i = argv.indexOf(ad); return i === -1 ? null : argv[i + 1] ?? null; };
const KOK = deger('--kok');
if (!KOK) throw new Error('--kok <depo kökü> gerekli');
const UYGULA = argv.includes('--uygula');
const YEDEK = deger('--yedek');
if (UYGULA && !YEDEK) throw new Error('--uygula için --yedek <dizin> gerekli');
const TESTLER = join(KOK, 'supabase', 'tests');
const BEKLENEN_DOSYA = 133;
const BEKLENEN_CUMLE = 169;

function sqlDosyalari(dizin) {
  const sonuc = [];
  for (const ad of readdirSync(dizin)) {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) sonuc.push(...sqlDosyalari(yol));
    else if (ad.endsWith('.sql')) sonuc.push(yol);
  }
  return sonuc.sort();
}

const BASLIK = /insert\s+into\s+auth\.users\s*\(([^)]*)\)\s*values/gi;

function yorumSatirindaMi(metin, idx) {
  const satirBasi = metin.lastIndexOf('\n', idx - 1) + 1;
  return metin.slice(satirBasi, idx).trimStart().startsWith('--');
}

// Döner: { metin, cumle, demet, atlanan }
function donustur(metin) {
  let cumle = 0, demet = 0, atlanan = 0, cikti = '', i = 0, m;
  BASLIK.lastIndex = 0;
  while ((m = BASLIK.exec(metin)) !== null) {
    const bas = m.index;
    if (yorumSatirindaMi(metin, bas)) continue;
    if (/email_confirmed_at/i.test(m[1])) { atlanan++; continue; }
    const kolonSon = bas + m[0].indexOf('(') + 1 + m[1].length; // ')' konumu
    cikti += metin.slice(i, kolonSon) + ', email_confirmed_at';
    i = kolonSon;
    let j = bas + m[0].length, derinlik = 0, demetAcik = false;
    while (j < metin.length) {
      const ch = metin[j];
      if (ch === '-' && metin[j + 1] === '-') { // satır yorumu: satır sonuna dek atla
        const sat = metin.indexOf('\n', j);
        j = sat === -1 ? metin.length : sat + 1; continue;
      }
      if (ch === '/' && metin[j + 1] === '*') { // blok yorum: kapanışa dek atla
        const son = metin.indexOf('*/', j + 2);
        j = son === -1 ? metin.length : son + 2; continue;
      }
      if (ch === "'") { // dize: '' kaçışı dahil kapanışa dek atla
        let k = j + 1;
        while (k < metin.length) {
          if (metin[k] === "'") { if (metin[k + 1] === "'") { k += 2; continue; } break; }
          k++;
        }
        j = k + 1; continue;
      }
      if (ch === '(') { derinlik++; demetAcik = true; j++; continue; }
      if (ch === ')') {
        derinlik--;
        if (derinlik === 0 && demetAcik) { cikti += metin.slice(i, j) + ', now()'; i = j; demet++; demetAcik = false; }
        j++; continue;
      }
      if (derinlik === 0 && (ch === ';' || metin.startsWith('$$', j))) break;
      j++;
    }
    cumle++;
    BASLIK.lastIndex = j;
  }
  cikti += metin.slice(i);
  return { metin: cikti, cumle, demet, atlanan };
}

const sonuclar = [];
let toplamCumle = 0, toplamDemet = 0;
for (const yol of sqlDosyalari(TESTLER)) {
  const ham = readFileSync(yol);
  const r = donustur(ham.toString('latin1'));
  if (r.cumle === 0) continue;
  const goreli = yol.slice(KOK.length + 1).replace(/\\/g, '/');
  sonuclar.push({ yol, goreli, ham, r });
  toplamCumle += r.cumle; toplamDemet += r.demet;
  console.log(`${goreli}\t cümle ${r.cumle}\t demet ${r.demet}\t atlanan ${r.atlanan}`);
}
console.log(`TOPLAM dosya ${sonuclar.length} cümle ${toplamCumle} demet ${toplamDemet} (${UYGULA ? 'UYGULANIYOR' : 'kuru koşu'})`);
if (sonuclar.length === 0) throw new Error('kör tarama: hiç dosya bulunamadı');
if (sonuclar.length !== BEKLENEN_DOSYA || toplamCumle !== BEKLENEN_CUMLE) {
  throw new Error(`beklenen dosya ${BEKLENEN_DOSYA} / cümle ${BEKLENEN_CUMLE}; hiçbir dosya yazılmadı`);
}
if (sonuclar.some((s) => s.goreli.includes('141_g110'))) {
  throw new Error('141_g110 dosyası dönüşüm listesinde (Sonnet-A dosyası); hiçbir dosya yazılmadı');
}
if (UYGULA) {
  for (const s of sonuclar) {
    const yedekYol = join(YEDEK, s.goreli);
    mkdirSync(dirname(yedekYol), { recursive: true });
    writeFileSync(yedekYol, s.ham);
  }
  for (const s of sonuclar) writeFileSync(s.yol, Buffer.from(s.r.metin, 'latin1'));
  console.log(`UYGULANDI: ${sonuclar.length} dosya yazıldı; özgün baytlar ${YEDEK} altında`);
}
```

- [ ] **Adım 4 — kuru koşu:** `node <scratchpad>/fikstur-eposta.mjs --kok "e:/Proje/Kayıt"` → rapor:
  `TOPLAM dosya 133 cümle 169 demet 594` (DÜZELTME, Koşu A: D = 594); `91_g39_denetim_kullanim.sql` satırı
  "cümle 3 demet 7" (DÜZELTME: planın ilk sürümü "cümle 1 demet 1" diyordu — dosyada üç cümle var: 5 demet +
  `last_sign_in_at`'lı 1 demet [`now(), now())` olur] + 1 demet); `133_g91_platform_mfa_zorlamasi.sql` satırı
  "cümle 3 demet 5" (dollar-quote içindeki dahil). Dönüştürülecek cümlesi olmayan dosya (141 dahil) raporda
  görünmez (DÜZELTME: "atlanan 1" notu yanlıştı). Çalışma ağacı hâlâ temiz (`git --no-optional-locks status
  --porcelain` → yalnız yeni test dosyası).
- [ ] **Adım 5 — uygula:** aynı komut `--uygula` ile; ardından ölçümler: `git diff --numstat --
  supabase/tests | wc -l` → 133; `git diff --numstat -- supabase/tests | awk '$1 != $2 {print}' | wc -l`
  → 0 (her dosyada eklenen = silinen); `git diff -U0 -- supabase/tests | grep -c '^+.*email_confirmed_at'`
  → 169; `git diff -U0 -- supabase/tests | grep -c "^+.*, now())"` → D; `grep -rn 'insert into
  auth.users (' supabase/tests | grep -v ':\s*--' | grep -vc email_confirmed_at` → 0 (taban 169);
  `git ls-files --eol supabase/tests | awk '{print $2}' | sort | uniq -c` → `72 w/crlf` / `73 w/lf`;
  `git diff --check` boş. (T2'nin yeni `141` dosyası zaten kolonu taşır; betik onu dönüşüm listesine almaz —
  listeye girerse yazmadan durur.)
- [ ] **Adım 6 — yeşili gör:** `npx vitest run tests/pgtap-fikstur-eposta-bekcisi.test.ts` → 3/3.
  `npx tsc --noEmit` (apps/web) → 0. Veritabanı KOŞULMAZ (denetçi kapısı: `db reset` → `test db`
  146/146 — `123_g79_yardimci_null.sql`, `66`, `95`, `118`, `134` dahil tümü yeşil).

### T4 — `supabase/config.toml` + `CLAUDE.md` (Sonnet-B)

**Files:** Modify: `supabase/config.toml` (çalışma ağacında CRLF — DÜZELTME, Koşu A: planın ilk sürümü "LF"
diyordu; bkz. §2 satır sonları notu), `CLAUDE.md` (LF).

- [ ] **`[auth.email]`:** `enable_confirmations = false` satırının ÜSTÜNE yorum bloğu, satır `= true`:

```toml
# G110 (2026-10-15) — e-posta doğrulama ZORUNLU: canlı ile aynı (Confirm email AÇIK).
# Yerel/CI'da doğrulama bağlantısı Mailpit'ten okunur (http://127.0.0.1:54324;
# e2e helpers/mailpit.ts). `[auth.rate_limit] email_sent` yerel Mailpit'te UYGULANMAZ
# (CLI GoTrue'ya 360000 verir, ölçüm 2026-10-15); tek kısıt aşağıdaki max_frequency.
enable_confirmations = true
```

- [ ] **`[auth.sms]`:** `enable_confirmations = false` satırının ÜSTÜNE yorum bloğu, satır `= true`
  (`enable_signup = false` AYNEN kalır):

```toml
# G110 — telefonla kayıt KAPALI kalır (enable_signup = false); bu anahtar yalnız GoTrue'nun
# "mevcut DOĞRULANMIŞ e-postayla kayıt" dalını belirler: e-posta VE telefon onayı birlikte
# açıkken sessiz sahte yanıt (`identities: []`, e-posta gitmez), biri kapalıyken 422
# user_already_exists. Canlı kombinasyon ikisi açık; yerel aynı tutulur (teknik-mimari §8.3).
enable_confirmations = true
```

- [ ] **`CLAUDE.md` damga:** "bugün: `20261013100000`'den sonra" → "bugün: `20261015100000`'den sonra".
- [ ] **`CLAUDE.md` kural:** G107 maddesinin (`(G107, 2026-10-08) **Yoruma satır numarası yazılmaz.**`)
  BİTİMİNDEN sonra, `### Süreç` başlığından ÖNCE yeni madde:

```
- (G110, 2026-10-15) **E-posta doğrulama sunucuda zorlanır.** Oturumu veren tek kapı GoTrue
  (`enable_confirmations`, yerel/CI'da e-posta + telefon onayı AÇIK — canlı parite), ikinci güvence DB:
  `public.eposta_dogrulanmis()` koşulu altı üyelik yardımcısında (`current_org_ids`, `current_role`,
  `ef_rol_baglami`, `current_guardian_child_ids`, `current_teacher_class_ids`,
  `current_teacher_child_ids`). Bu yardımcılardan birini yeniden kuran HER migration koşulu korur
  (bekçi `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql`). pgTAP fikstüründe HER
  `insert into auth.users (…)` kolon listesi `email_confirmed_at` taşır (`now()`); aksi hâlde negatif
  iddialar boş kümeden sahte yeşil geçer — bekçi `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts`.
  e2e doğrulama bağlantısını Mailpit'ten okur (`apps/web/e2e/helpers/mailpit.ts`).
```

- [ ] **Kanıt:** `grep -c "enable_confirmations = true" supabase/config.toml` → 2 (taban 0); `grep -c
  "enable_confirmations = false" supabase/config.toml` → 0 (taban 2); `grep -c "G110" supabase/config.toml`
  → 2 (yorum satırları dahil ölçülür); `grep -c "20261015100000" CLAUDE.md` → 1 (taban 0); `grep -c
  "20261013100000" CLAUDE.md` → 0 (taban 1); `grep -c "(G110, 2026-10-15)" CLAUDE.md` → 1; `git diff
  --numstat -- CLAUDE.md` → 10/1 (madde 9 satır eklenir + damga satırı 1/1); `tr -cd '\r' <
  supabase/config.toml | wc -c` = `wc -l` (494 = 494; DÜZELTME, Koşu A: planın ilk sürümü "→ 0" diyordu, dosya
  CRLF'ydi; bölme Opus'u ölçütü "CR = satır sayısı, `git ls-files --eol` w/crlf değişmez" diye düzeltti, teslim
  bu ölçütü karşıladı; ölçüt değişikliği kullanıcıya Koşu A raporunda bildirildi).

**Koşu A kabul (Fable kapısı):** `npx tsc --noEmit` 0 · `npx -y supabase@2.116.0 db reset` →
`npx -y supabase@2.116.0 test db` 146/146 yeşil · `npx vitest run tests/pgtap-fikstur-eposta-bekcisi.test.ts
tests/migration-not-in-guard.test.ts tests/satir-atif-bekcisi.test.ts` yeşil · `git ls-files --eol
supabase/tests` dağılımı 72/73 · `git diff --numstat` yalnız kapsam (133 fikstür + config + CLAUDE.md) +
`??` iki yeni dosya (migration, 141) + bekçi testi · `git diff --check` boş. Yığın: `db reset`
GoTrue'yu yeniden başlatmaz — config değişikliğinin etkisi için Fable Koşu A kapısında `npx -y
supabase@2.116.0 stop` + `start` koşar ve `docker exec supabase_auth_anaokulu sh -c 'env | grep
AUTOCONFIRM'` → `GOTRUE_MAILER_AUTOCONFIRM=false`, `GOTRUE_SMS_AUTOCONFIRM=false`. Commit: `feat(g110):
Koşu A — …`.

## 4. Koşu B — uygulama

### T5 — `features/auth/api.ts` + `features/auth/messages.ts` + testler (Sonnet-A)

**Files:** Modify: `apps/web/src/features/auth/api.ts` (CRLF), `apps/web/src/features/auth/messages.ts`
(CRLF), `apps/web/tests/features/auth-messages.test.ts` (CRLF). Create:
`apps/web/tests/features/auth-api-signup.test.ts` (LF, ilk satır `// @vitest-environment jsdom`).

**Interfaces (produces — T6 bunlara karşı yazar):**
- `export function authHataKodu(error: unknown): string | null` (`messages.ts`): `isAuthApiError(error)`
  ve `error.code` boş olmayan dize ise kod, aksi hâlde `null`.
- `AUTH_METIN.callback.eposta` = `{ baslik: 'E-posta doğrulama', tamamlaniyor: 'E-posta adresiniz
  doğrulanıyor…', hataBaslik: 'Doğrulama tamamlanamadı', suresiDolmus: 'Doğrulama bağlantısının süresi
  dolmuş ya da daha önce kullanılmış. Giriş yapmayı deneyin; hesabınız henüz doğrulanmamışsa yeni bir
  bağlantı isteyebilirsiniz.', genel: 'E-posta doğrulaması tamamlanamadı. Lütfen tekrar deneyin ya da
  giriş yapın.' }` (mevcut `callback.girisDon` 'Girişe dön' aynen kullanılır).
- `export function dogrulamaDonusAdresi(): string` (`api.ts`) → `${window.location.origin}/auth/callback?
  tur=eposta&next=%2Fonboarding`.

- [ ] **Adım 1 — testleri yaz (KIRMIZI):** `auth-api-signup.test.ts`:

```ts
// @vitest-environment jsdom
// apps/web/tests/features/auth-api-signup.test.ts — G110 Koşu B (T5).
// signUpOwner: canlıda `Confirm email` + `Confirm phone` açıkken GoTrue mevcut
// DOĞRULANMIŞ e-postaya sessiz sahte kullanıcı döner (`identities: []`, e-posta
// gitmez — spec §2.2 #9b); yalnız biri açıkken 422 `user_already_exists`. İki şekil
// de AYNI hataya (K-G42-2 / K-G110-2 "Bu e-posta ile bir hesap zaten var.") çevrilir.
// Kalıp: auth-api-google.test.ts (docblock + supabase mock'u, gerçek api.ts).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isAuthApiError } from '@supabase/supabase-js';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { auth: { signUp: vi.fn() } },
}));

import { supabase } from '../../src/lib/supabase';
import { signUpOwner, dogrulamaDonusAdresi } from '../../src/features/auth/api';
import { mapAuthError } from '../../src/features/auth/messages';

const mockedSignUp = vi.mocked(supabase.auth.signUp);
const GIRDI = {
  fullName: 'Ayşe Yılmaz', email: 'ayse@okul.com', password: 'x'.repeat(10),
  aydinlatmaOkundu: true as const, kosullarKabul: true as const,
};
function yanit(user: unknown) {
  return { data: { user, session: null }, error: null } as never;
}

describe('signUpOwner — sahte yanıt ve dönüş adresi (G110)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('identities boş dizi → user_already_exists kodlu AuthApiError; mapAuthError mevcut-hesap metnini verir', async () => {
    mockedSignUp.mockResolvedValue(yanit({ id: 'sahte', email: GIRDI.email, identities: [] }));
    const hata = await signUpOwner(GIRDI).catch((e: unknown) => e);
    expect(isAuthApiError(hata)).toBe(true);
    expect((hata as { code?: string }).code).toBe('user_already_exists');
    expect((hata as { status?: number }).status).toBe(422);
    expect(mapAuthError(hata)).toBe('Bu e-posta ile bir hesap zaten var.');
  });
  it('identities bir öğe → çözülür (gerçek yeni hesap)', async () => {
    mockedSignUp.mockResolvedValue(yanit({ id: 'u1', email: GIRDI.email, identities: [{ identity_id: 'i1' }] }));
    await expect(signUpOwner(GIRDI)).resolves.toBeUndefined();
  });
  it('user null → çözülür', async () => {
    mockedSignUp.mockResolvedValue(yanit(null));
    await expect(signUpOwner(GIRDI)).resolves.toBeUndefined();
  });
  it('identities alanı yoksa çözülür (Review Focus 1 — fail-open: bilgi yoksa hata üretilmez)', async () => {
    mockedSignUp.mockResolvedValue(yanit({ id: 'u1', email: GIRDI.email }));
    await expect(signUpOwner(GIRDI)).resolves.toBeUndefined();
  });
  it('GoTrue hatası olduğu gibi fırlatılır', async () => {
    const gotrue = { __isAuthError: true, name: 'AuthApiError', message: 'x', status: 429, code: 'over_email_send_rate_limit' };
    mockedSignUp.mockResolvedValue({ data: { user: null, session: null }, error: gotrue } as never);
    await expect(signUpOwner(GIRDI)).rejects.toBe(gotrue);
  });
  it('emailRedirectTo dönüş sayfasıdır: tur=eposta ve tek kodlanmış next=/onboarding', async () => {
    mockedSignUp.mockResolvedValue(yanit(null));
    await signUpOwner(GIRDI);
    const call = mockedSignUp.mock.calls[0][0] as { options: { emailRedirectTo: string } };
    expect(call.options.emailRedirectTo).toBe(`${window.location.origin}/auth/callback?tur=eposta&next=%2Fonboarding`);
    expect(dogrulamaDonusAdresi()).toBe(call.options.emailRedirectTo);
  });
});
```

  `auth-messages.test.ts` sonuna (+2 `it`): `authHataKodu`: `fakeAuthApiError('email_not_confirmed')` →
  `'email_not_confirmed'`; `new Error('x')` → `null`; `{ __isAuthError: true, name: 'AuthApiError',
  status: 400 }` (kodsuz) → `null`. `AUTH_METIN.callback.eposta` beş anahtarı yukarıdaki dizgelerle
  BİREBİR (`toEqual`).
- [ ] **Adım 2 — kırmızıyı gör:** `npx vitest run tests/features/auth-api-signup.test.ts
  tests/features/auth-messages.test.ts` → yeni testler kırmızı (import/undefined).
- [ ] **Adım 3 — `messages.ts`:** `callback` bloğunun sonuna `eposta` alt nesnesi (yukarıdaki beş dizge,
  G110 yorumuyla: aynı sayfa, `tur=eposta`, `otp_expired` yalnız bu modda eşlenir); `mapAuthError`
  tanımının ÜSTÜNE:

```ts
// G110 — çağıranın (login.tsx) belirli bir GoTrue koduna göre dallanması için:
// isAuthApiError + boş olmayan `code`; başka her şey null (mapAuthError genel metne düşer).
export function authHataKodu(error: unknown): string | null {
  return isAuthApiError(error) && typeof error.code === 'string' && error.code.length > 0 ? error.code : null;
}
```

- [ ] **Adım 4 — `api.ts`:** import satırına `import { AuthApiError } from '@supabase/supabase-js';`;
  `signUpOwner` ÜSTÜNE:

```ts
// G110 (K-G110-4) — doğrulama bağlantısının dönüş adresi: Google dönüş sayfası
// e-posta modunda (`tur=eposta`), başarıda doğrudan okul kurulum sihirbazı. `next`
// URLSearchParams ile TEK kez kodlanır (`%2Fonboarding`); GoTrue bu adresi
// `redirect_to` olarak sorgu dahil korur (ölçüm 2026-10-15). İzin listesi: canlı
// `/**` globu, yerel `http://localhost:5173/**` ve `http://localhost:4173/**`.
export function dogrulamaDonusAdresi(): string {
  const sorgu = new URLSearchParams({ tur: 'eposta', next: '/onboarding' });
  return `${window.location.origin}/auth/callback?${sorgu.toString()}`;
}
```

  `signUpOwner`: `const { data, error } = await supabase.auth.signUp({ … emailRedirectTo:
  dogrulamaDonusAdresi(), … })`; `if (error) throw error;` SONRASINA:

```ts
  // G110 (K-G110-2) — canlıda `Confirm email` + `Confirm phone` açıkken GoTrue mevcut
  // DOĞRULANMIŞ e-postaya hata DEĞİL, sessiz sahte kullanıcı döner (`identities: []`,
  // e-posta gitmez; spec §2.2 #9b). Kullanıcı "e-postanı doğrula" ekranında hiç
  // gelmeyecek bir e-postayı beklemesin diye bu şekil 422 ile AYNI koda çevrilir;
  // ekran mevcut catch yolunu (mapAuthError → "Bu e-posta ile bir hesap zaten var.")
  // kullanır. `identities` alanı yoksa karar VERİLMEZ (bilgi yoksa hata üretilmez).
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new AuthApiError('User already registered', 422, 'user_already_exists');
  }
```

  `signUpOwner` üstündeki mevcut captcha yorumu AYNEN kalır; yeni davranışın açıklaması yalnız yukarıdaki
  iki yorum bloğundadır (`dogrulamaDonusAdresi` üstü ve `identities` kontrolü üstü).
- [ ] **Adım 5 — yeşil + kanıt:** `npx vitest run tests/features/auth-api-signup.test.ts
  tests/features/auth-messages.test.ts tests/features/auth-api-legal.test.ts tests/routes/register.test.tsx`
  → 6 + 26 + 3 + 13 = 48 yeşil (DÜZELTME, Koşu B: `auth-messages.test.ts` `it.each` 5 vaka sayar; `it(` sayısı
  21 doğru); `npx tsc --noEmit` 0; `grep -c AuthApiError apps/web/src/features/auth/api.ts`
  → 3 (yorum satırları dahil ölçülür: import + throw + yorumda bir anım; yorum dışı 2; taban 0); `grep -c "tur=eposta" …api.ts` → ≥ 1; `grep -c
  "emailRedirectTo: dogrulamaDonusAdresi()" …api.ts` → 1; `grep -c "/login\`" …api.ts` → 0 (taban 1,
  `grep -cF`); `grep -c "eposta: {" …messages.ts` → 1; `grep -c "export function authHataKodu"
  …messages.ts` → 1; `tr -cd '\r' < …api.ts | wc -c` = satır sayısı (CRLF korunur; messages.ts ve
  auth-messages.test.ts aynı); `git diff --numstat` yalnız üç dosya + `??` yeni test.

### T6 — `routes/auth/callback.tsx` + `routes/auth/login.tsx` + testler (Sonnet-B)

**Files:** Modify: `apps/web/src/routes/auth/callback.tsx` (LF), `apps/web/src/routes/auth/login.tsx`
(CRLF), `apps/web/tests/routes/callback.test.tsx` (LF), `apps/web/tests/routes/login.test.tsx` (CRLF),
`apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` (LF).

**Consumes:** T5 arayüzleri (`authHataKodu`, `AUTH_METIN.callback.eposta`) — Opus bölme kartına
BİREBİR yazar; Sonnet-B T5 bitmeden bu adlara karşı yazar.

- [ ] **Adım 1 — callback testleri (KIRMIZI, +7 `it` → 33):** `METIN` sabitine `eposta` beş dizgesi
  (T5 ile BİREBİR); `kur(next, tur?)` yardımcısı adresi `/auth/callback?tur=eposta[&next=…]` kurar.
  Testler: (a) e-posta modu bekleme: tek `h1` "E-posta doğrulama" + "E-posta adresiniz doğrulanıyor…";
  (b) e-posta modu başarı + `next=/onboarding` → `/onboarding` yer tutucusu (`{ path: '/onboarding',
  element: <p>sihirbaz</p> }` eklenir); (c) e-posta modu başarı, `next` yok → `/` (Review Focus 2); (d)
  e-posta modu anonim + hash `#error=access_denied&error_code=otp_expired&error_description=Email+link+is+
  invalid+or+has+expired` → `h1` "Doğrulama tamamlanamadı" + `suresiDolmus` metni + "Girişe dön"
  (`/login`); `error_description` ekranda YOK; (e) e-posta modu anonim + hash yok → `genel` metni; (f)
  Google modu (tur yok) + yalnız `error_code=otp_expired` (DÜZELTME, Koşu B: `error=access_denied` de taşırsa
  Google modu `iptal` metnine düşer) → MEVCUT `genel` Google metni (regresyon: e-posta metinleri
  Google modunda görünmez); (g) authenticated + e-posta modu + hash hata → hata GÖSTERİLMEZ, `next`'e
  gidilir (Review Focus 3). (a–g yedi senaryo; `it` sayısı 26 → 33 olur — f ve g ayrı `it`.)
- [ ] **Adım 2 — login testi (KIRMIZI, +2 `it` → 40):** `renderLogin` yönlendiricisine `{ path:
  '/verify-email', element: <VerifyEmailPage /> }` (import `../../src/routes/auth/verify-email`; api
  zaten mock). Test 1: `mockedSignIn.mockRejectedValue(fakeAuthApiError('email_not_confirmed'))` →
  `await screen.findByRole('heading', { level: 1, name: 'E-postanızı doğrulayın' })`; `screen.getByText(/
  adresine bir doğrulama bağlantısı gönderdik/)`; `screen.getByRole('button', { name: 'Doğrulama e-postasını
  tekrar gönder' })`; `screen.queryByText('panel')` null; `screen.queryByRole('alert')` null. Test 2
  (Review Focus 4): önce `rolSec(user)` ve "Beni hatırla" kutusu işaretlenir (DÜZELTME, Koşu B: işaretlenmezse
  localStorage iddiası hiçbir şey ölçmez), sonra aynı ret → `sessionStorage.getItem('anaokulu.giris-rol-
  kontrol')` null ve `localStorage.getItem('anaokulu.hatirlanan-eposta')` null (anahtar adını
  `features/auth/giris-rolleri.ts`'ten OKU; farklıysa gerçek adı kullan).
- [ ] **Adım 3 — h1 sözleşmesi (+2 `it` → 22):** mevcut iki callback `it`inin yanına e-posta modu
  bekleme ve hata dalı (`renderRoute('/auth/callback', <CallbackPage />, '/auth/callback?tur=eposta')` —
  üçüncü argüman `initialUrl`, rota yolu sorgu TAŞIMAZ; `useSession` mock kalıbı dosyadaki gibi); tek `h1`
  ve metin "E-posta doğrulama" / "Doğrulama tamamlanamadı".
- [ ] **Adım 4 — `callback.tsx`:**

```ts
// G110 — iki mod, tek sayfa: `tur=eposta` kayıt sonrası doğrulama dönüşüdür
// (signUpOwner emailRedirectTo = dogrulamaDonusAdresi()). Başlık, bekleme ve hata
// metinleri AUTH_METIN.callback.eposta'dan; `otp_expired` (süresi dolmuş ya da
// kullanılmış bağlantı) YALNIZ bu modda eşlenir. Durum makinesi değişmez: oturum
// kurulduysa (aynı tarayıcıda ikinci tıklama dahil) hata gösterilmez, `next`e gidilir.
type DonusTuru = 'google' | 'eposta';

function hataMetni(hata: AdresHatasi | null, tur: DonusTuru): string {
  if (tur === 'eposta') {
    return hata?.errorCode === 'otp_expired'
      ? AUTH_METIN.callback.eposta.suresiDolmus
      : AUTH_METIN.callback.eposta.genel;
  }
  if (hata?.errorCode === 'provider_email_needs_verification') {
    return AUTH_METIN.callback.epostaDogrulanmamis;
  }
  if (hata?.error === 'access_denied') return AUTH_METIN.callback.iptal;
  return AUTH_METIN.callback.genel;
}
```

  Bileşende: `const tur: DonusTuru = params.get('tur') === 'eposta' ? 'eposta' : 'google';` ·
  `const baslik = tur === 'eposta' ? AUTH_METIN.callback.eposta.baslik : AUTH_METIN.callback.baslik;` ·
  `tamamlaniyor` ve `hataBaslik` aynı seçimle · hata dalında `description={hataMetni(hata, tur)}`.
  Bekleyen rol işareti mantığı DEĞİŞMEZ (e-posta modunda işaret yoktur, tüketim no-op). Dosya başı
  yorumuna iki modun kaydı; satır numarası yok.
- [ ] **Adım 5 — `login.tsx`:** import `AUTH_METIN, mapAuthError` satırına `authHataKodu`; `onSubmit`
  catch bloğunun BAŞINA:

```ts
      // G110 (D8) — doğrulanmamış hesap: form hatası yerine doğrulama sayfası
      // (tekrar gönder düğmesi orada). Yan etki yok: beni-hatırla ve rol işareti
      // yalnız başarı dalında yazılır.
      if (authHataKodu(error) === 'email_not_confirmed') {
        navigate('/verify-email', { state: { email: values.email } });
        return;
      }
```

- [ ] **Adım 6 — yeşil + kanıt:** `npx vitest run tests/routes/callback.test.tsx tests/routes/login.test.tsx
  tests/routes/auth-h1-sozlesmesi.test.tsx tests/routes/verify-email.test.tsx` → 33 + 42 + 22 + 10 = 107 yeşil
  (DÜZELTME, Koşu B: `login.test.tsx` `it.each` 2 vaka; `it(` 40 doğru); `npx tsc --noEmit` 0; `grep -c "'tur'"
  …callback.tsx` → 1 (taban 0); `grep -c otp_expired …callback.tsx` → yorum dışı 1 (düz 2: `hataMetni`
  yorumu da anar; taban 0); `grep -c email_not_confirmed …login.tsx` → 1 (taban 0); `grep -c
  authHataKodu …login.tsx` → 2 (import + kullanım); `grep -c "^\s*it(" tests/routes/callback.test.tsx`
  → 33; `… login.test.tsx` → 40; `… auth-h1-sozlesmesi.test.tsx` → 22; `tr -cd '\r' < …login.tsx |
  wc -c` = satır sayısı; `…callback.tsx` → 0.

**Koşu B kabul (Fable kapısı):** `npx tsc --noEmit` 0 · `npm run lint` 0 · hedefli vitest (8 dosya) ·
`npm run build` 0 + paket bütçesi (260 KB gzip; `AuthApiError` zaten auth-js'in giriş paketinde) ·
tarayıcı turu (Playwright MCP, yerel yığın Koşu A yapılandırmasıyla): `/register` yeni adres →
`/verify-email`; Mailpit'teki bağlantı → `/onboarding` "Okul Bilgileri"; aynı bağlantı yeni bağlamda →
"Doğrulama tamamlanamadı" + metin; `/register` seed `demo-mudur@ornek.local` → "Bu e-posta ile bir hesap
zaten var."; doğrulanmamış hesapla `/login` → `/verify-email` · `git diff --numstat` yalnız kapsam + `??`
yeni test. Commit: `feat(g110): Koşu B — …`.

## 5. Koşu C — e2e + belgeler

### T7 — e2e: Mailpit yardımcısı, fikstür, iki spec (Sonnet-A; KENDİ iki spec'ini koşma izni)

**Files:** Create: `apps/web/e2e/helpers/mailpit.ts` (LF), `apps/web/e2e/eposta-dogrulama.spec.ts` (LF).
Modify: `apps/web/e2e/helpers/kurulum.ts` (CRLF), `apps/web/e2e/temel-akis.spec.ts` (CRLF).

**İzin (kullanıcı kararı 2026-09-23 "yalnız gerektiğinde"):** bu Sonnet YALNIZ `npx playwright test
--config=e2e/playwright.config.ts e2e/temel-akis.spec.ts e2e/eposta-dogrulama.spec.ts` koşar (build YOK;
`dist/` Fable'ın Koşu B sonrası build'i; önce `docker restart supabase_edge_runtime_anaokulu`
GEREKMEZ — EF değişmedi). Diğer spec'ler ve vitest koşulmaz. Locator kuralı: kapsayıcı (`getByRole('main')`,
`getByRole('alert')`, `getByRole('heading', { level: 1 })`) ya da `exact: true`; çıplak `page.getByText` YASAK.

- [ ] **Adım 1 — `helpers/mailpit.ts`:**

```ts
// apps/web/e2e/helpers/mailpit.ts — G110 Koşu C (T7). Yerel Supabase yığınının
// e-posta yakalayıcısı Mailpit (konteyner `supabase_inbucket_anaokulu`, port 54324;
// CI'da aynı). Yalnız doğrulama e-postasındaki GoTrue bağlantısını okur; yaprak
// modül (yalnız global fetch — node-globals.d.ts dar yüzeyi, import yok).
const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

interface MailpitOzet { ID: string; Subject: string; Created: string }
interface MailpitMesaj { ID: string; Text?: string; HTML?: string }

// GoTrue doğrulama bağlantısı: …/auth/v1/verify?token=…&type=signup&redirect_to=…
// HTML gövdesinde `&amp;` olarak kaçışlıdır; eşleşme sonrası çözülür.
const DOGRULAMA_BAGLANTISI = /https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]*type=signup[^\s"'<>]*/;

/** `email` adresine gelen EN YENİ doğrulama e-postasındaki bağlantıyı döner; yoklar (varsayılan 20 × 500 ms). */
export async function dogrulamaBaglantisiniBekle(
  email: string,
  secenek: { deneme?: number; aralikMs?: number } = {},
): Promise<string> {
  const deneme = secenek.deneme ?? 20;
  const aralikMs = secenek.aralikMs ?? 500;
  for (let i = 0; i < deneme; i++) {
    const ara = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    if (ara.ok) {
      const { messages } = (await ara.json()) as { messages?: MailpitOzet[] };
      const enYeni = messages?.[0]; // Mailpit yeniden eskiye sıralar
      if (enYeni) {
        const res = await fetch(`${MAILPIT_URL}/api/v1/message/${enYeni.ID}`);
        if (res.ok) {
          const mesaj = (await res.json()) as MailpitMesaj;
          const m = `${mesaj.Text ?? ''}\n${mesaj.HTML ?? ''}`.match(DOGRULAMA_BAGLANTISI);
          if (m) return m[0].replace(/&amp;/g, '&');
        }
      }
    }
    await new Promise((r) => setTimeout(r, aralikMs));
  }
  throw new Error(
    `Mailpit'te ${email} için doğrulama bağlantısı bulunamadı (${deneme} × ${aralikMs} ms; MAILPIT_URL=${MAILPIT_URL}).`,
  );
}
```

- [ ] **Adım 2 — `kurulum.ts`:** `yeniOkulKur` (1) adımı: GoTrue `/signup` yerine yönetici API
  (`platformYetkilisiKur` kalıbı BİREBİR — `POST ${SUPABASE_URL}/auth/v1/admin/users`, `apikey` +
  `Authorization: Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, gövde `{ email, password, email_confirm: true,
  user_metadata: { full_name: 'E2E Kurucu', legal_kanal: 'register', legal_aydinlatma_surum:
  HUKUKI_METIN_SURUMLERI.platform_aydinlatma, legal_kosullar_surum: HUKUKI_METIN_SURUMLERI.
  kullanim_kosullari } }`; hata: `E2E kurucu hesabı oluşturulamadı: …`); (2) `const { accessToken } =
  await girisYap(email, password);` (mevcut yardımcı); (3) `create-organization` çağrısı DEĞİŞMEZ.
  Başlık yorumu yeniden: "GoTrue yerelde de doğrulama ister (G110); fikstür hesabı yönetici API'siyle
  doğrulanmış açılır, oturum şifreyle". Eski "enable_confirmations = false" cümleleri ve `access_token
  dönmedi` hatası KALKAR. Yeni dışa aktarım:

```ts
// G110 — doğrulanmamış hesap: gerçek kayıt ucu (anon `/signup`), oturum BEKLENMEZ.
// `eposta-dogrulama.spec.ts` "doğrulanmamış hesapla giriş" senaryosu için.
export async function dogrulanmamisHesapAc(email: string, password: string): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY as string },
    body: JSON.stringify({
      email,
      password,
      data: {
        full_name: 'E2E Doğrulanmamış',
        legal_kanal: 'register',
        legal_aydinlatma_surum: HUKUKI_METIN_SURUMLERI.platform_aydinlatma,
        legal_kosullar_surum: HUKUKI_METIN_SURUMLERI.kullanim_kosullari,
      },
    }),
  });
  if (!res.ok) throw new Error(`GoTrue signup başarısız: ${await hataMetni(res)}`);
  const body = (await res.json()) as { access_token?: string };
  if (body.access_token) {
    throw new Error('signup oturum döndürdü — yerel yığında [auth.email] enable_confirmations = true olmalı (G110).');
  }
}
```

- [ ] **Adım 3 — `temel-akis.spec.ts`:** "Hesap Oluştur" tıklamasından sonrası:

```ts
  // G110 — GoTrue yerelde de doğrulama ister: oturum yok, /verify-email, e-posta Mailpit'te.
  await expect(page).toHaveURL(/\/verify-email$/);
  await expect(page.getByRole('heading', { level: 1, name: 'E-postanızı doğrulayın' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Doğrulama e-postasını tekrar gönder' })).toBeVisible();
  const baglanti = await dogrulamaBaglantisiniBekle(email);
  // Bağlantı GoTrue'ya gider, 303 ile /auth/callback?tur=eposta&next=/onboarding#access_token=…
  await page.goto(baglanti);
  await expect(page).toHaveURL(/\/onboarding/);
```

  Ardından mevcut "Adım 1 — Okul Bilgileri" bloğu AYNEN. Eski yarış yorumu, `waitForURL(/\/(verify-email|
  no-organization)/)` dalı ve "Okulunu Kur" tıklaması KALKAR; import `dogrulamaBaglantisiniBekle`.
- [ ] **Adım 4 — `eposta-dogrulama.spec.ts`:**

```ts
import { test, expect } from '@playwright/test';
import { sifreAlani } from './helpers/giris';
import { dogrulanmamisHesapAc } from './helpers/kurulum';
import { dogrulamaBaglantisiniBekle } from './helpers/mailpit';

// apps/web/e2e/eposta-dogrulama.spec.ts — G110 Koşu C (T7). Doğrulama açıkken üç
// çıkmazın kapandığı uçtan uca: doğrulanmamış giriş → doğrulama sayfası; kullanılmış
// bağlantı → açıklama; mevcut e-postayla kayıt → açık mesaj (K-G110-2; yerel yığın
// e-posta + telefon onayı açık → GoTrue sessiz sahte yanıt döner, uygulama yakalar).
// Hesaplar `e2e-dogrulama+<zaman>@ornek.test` (E2E_EPOSTA_DESENI; teardown siler).
test.describe('e-posta doğrulama zorunluluğu (G110)', () => {
  test('doğrulanmamış hesapla giriş doğrulama sayfasına taşır ve tekrar gönder sunar', async ({ page }) => {
    const email = `e2e-dogrulama+${Date.now()}@ornek.test`;
    const password = 'Dogrulama123!';
    await dogrulanmamisHesapAc(email, password);

    await page.goto('/login');
    await page.getByLabel('E-posta').fill(email);
    await sifreAlani(page).fill(password);
    await page.getByRole('button', { name: /Giriş Yap$/ }).click();

    await expect(page).toHaveURL(/\/verify-email$/);
    await expect(page.getByRole('heading', { level: 1, name: 'E-postanızı doğrulayın' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Doğrulama e-postasını tekrar gönder' })).toBeEnabled();
  });

  test('kullanılmış doğrulama bağlantısı açıklama ve girişe dönüş gösterir', async ({ page, browser }) => {
    const email = `e2e-dogrulama+${Date.now()}@ornek.test`;
    await page.goto('/register');
    await page.getByLabel('Ad Soyad').fill('Dogrulama Testi');
    await page.getByLabel('E-posta').fill(email);
    await sifreAlani(page).fill('Dogrulama123!');
    await page.getByRole('checkbox', { name: /Aydınlatma Metni/ }).check();
    await page.getByRole('checkbox', { name: /Kullanım Koşulları/ }).check();
    await page.getByRole('button', { name: 'Hesap Oluştur' }).click();
    await expect(page).toHaveURL(/\/verify-email$/);

    const baglanti = await dogrulamaBaglantisiniBekle(email);
    await page.goto(baglanti); // ilk kullanım: oturum kurulur, sihirbaz
    await expect(page).toHaveURL(/\/onboarding/);

    // İkinci kullanım AYRI bağlamda (oturumsuz): GoTrue otp_expired ile döner.
    const baglam = await browser.newContext();
    const ikinci = await baglam.newPage();
    await ikinci.goto(baglanti);
    await expect(ikinci).toHaveURL(/\/auth\/callback\?tur=eposta/);
    await expect(ikinci.getByRole('heading', { level: 1, name: 'Doğrulama tamamlanamadı' })).toBeVisible();
    await expect(
      ikinci.getByRole('main').getByText('Doğrulama bağlantısının süresi dolmuş ya da daha önce kullanılmış', { exact: false }),
    ).toBeVisible();
    await expect(ikinci.getByRole('link', { name: 'Girişe dön' })).toHaveAttribute('href', '/login');
    await baglam.close();
  });

  test('kayıtlı e-postayla yeniden kayıt açıkça reddedilir (K-G110-2)', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Ad Soyad').fill('Mevcut Hesap');
    await page.getByLabel('E-posta').fill('demo-mudur@ornek.local');
    await sifreAlani(page).fill('BaskaSifre123!');
    await page.getByRole('checkbox', { name: /Aydınlatma Metni/ }).check();
    await page.getByRole('checkbox', { name: /Kullanım Koşulları/ }).check();
    await page.getByRole('button', { name: 'Hesap Oluştur' }).click();

    await expect(page.getByRole('alert').filter({ hasText: 'Bu e-posta ile bir hesap zaten var.' })).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });
});
```

  (`getByRole('main')` için AuthLayout'un `<main>` taşıdığı `components/layout/auth-layout.tsx`'ten
  doğrulanır; yoksa `EmptyState` kapsayıcısı `getByRole('region')`/`data-testid` ile kapsanır — çıplak
  `page.getByText` YASAK.)
- [ ] **Adım 5 — kanıt:** `npx tsc --noEmit` 0 (apps/web'in tek `tsconfig.json`'u `e2e`'yi de kapsar);
  `npx vitest run tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts` →
  `it(` 8 + 3, çalışma zamanı 2 dosya / 44 test yeşil (K1 spec başına +1; DÜZELTME Koşu C — plan '9 + 3'
  yazıyordu); iki spec koşusu yeşil (çıktı); `grep -c auth/v1/signup …kurulum.ts` → 1 (yalnız
  `dogrulanmamisHesapAc`); `grep -c auth/v1/admin/users …kurulum.ts` → 2; `grep -c enable_confirmations
  …kurulum.ts` → 1 (yalnız yeni hata metni); `grep -c no-organization …temel-akis.spec.ts` → 0 (taban 5);
  `grep -c enable_confirmations …temel-akis.spec.ts` → 0 (taban 2); `grep -c MAILPIT
  apps/web/e2e/helpers/mailpit.ts` → ≥ 2; `tr -cd '\r' < …kurulum.ts | wc -c` = satır sayısı (CRLF);
  `…temel-akis.spec.ts` aynı; yeni iki dosya CR 0.

### T8 — belgeler (Sonnet-B)

**Files:** Modify: `teknik-mimari.md` (LF), `docs/runbooks/restore.md` (CRLF), `emails/README.md` (CRLF).
Create: `docs/superpowers/checklists/2026-10-15-g110-eposta-dogrulama-kullanici-adimlari.md` (LF).

- [ ] **§4.3** — "**KAPANDI — G70 K3 …**" paragrafından SONRA, "### 4.4" başlığından ÖNCE yeni paragraf:
  "**G110 (2026-10-15) — e-posta doğrulama kapısı:** altı yardımcı (`current_org_ids`, `current_role`,
  `ef_rol_baglami`, `current_guardian_child_ids`, `current_teacher_class_ids`, `current_teacher_child_ids`)
  `(select public.eposta_dogrulanmis())` koşulunu taşır (`auth.users.email_confirmed_at`, DEFINER,
  API rollerine EXECUTE yok); doğrulanmamış hesap hiçbir okul verisini okuyamaz/yazamaz, DEFINER RPC
  bekçileri `yetkisiz` verir. Oturumu veren tek kapı GoTrue'dur (`enable_confirmations`); bu koşul panel
  ayarından bağımsız ikinci güvencedir. Kapı DIŞI: kullanıcının kendi `profiles` /
  `user_legal_acceptances` satırı, `get_my_suspended_orgs`, `mfa_oturumlarim`, `admin_*` RPC'leri. pgTAP
  `141` çift yönlü ölçer; fikstür kuralı: her `auth.users` eklemesi `email_confirmed_at` (bekçi
  `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts`). Migration
  `20261015100000_g110_eposta_dogrulama_kapisi.sql`; rapor `docs/audit/110`."
- [ ] **§5.3** — "- **Owner:** self-signup → okul kurulum sihirbazı → 30 gün deneme (REVİZYON G103,
  2026-10-05)." → "- **Owner:** self-signup → **e-posta doğrulama (zorunlu, G110 — bağlantı
  `/auth/callback?tur=eposta` üzerinden doğrudan sihirbaza iner)** → okul kurulum sihirbazı → 30 gün
  deneme (REVİZYON G103, 2026-10-05)."
- [ ] **§8.3 tablosu** — "| Confirm email | **Açık** | Sahte e-posta ile kayıt olmasın |" →
  "| Confirm email | **Açık** — yerel/CI de AÇIK (G110, `config.toml` `[auth.email]`); DB kapısı §4.3 |
  Sahte e-posta ile kayıt olmasın; kayıt → `/verify-email` → bağlantı → `/onboarding` |"; hemen altına
  yeni satır "| Confirm phone | **Açık (varsayılan; 🔒 canlı değeri kontrol listesi G110 #1)** — yerel
  `[auth.sms] enable_confirmations = true` | İki onay birlikte açıkken GoTrue mevcut DOĞRULANMIŞ
  e-postayla kayıtta sessiz sahte yanıt (`identities: []`) döner; `signUpOwner` bunu
  `user_already_exists`e çevirir (K-G110-2). Telefonla kayıt kapalı |".
- [ ] **§8.3 ⚠ paragrafı** — "⚠ Bu davranış bugün yalnız `enable_confirmations = false` olan yerel/dev …
  prod davranışı DOĞRULANMADI, 🔒 kullanıcı duman adımı." cümleleri (dört fiziksel satır; DÜZELTME Koşu C — plan 'iki satır' diyordu) → "**G110 (2026-10-15):**
  yerel yığın canlıyla aynı iki onayla koşar; ölçüm (GoTrue v2.196): mevcut doğrulanmış e-postayla kayıt
  → 200 + `identities: []` (e-posta gitmez), yalnız biri açıkken 422 `user_already_exists`; iki şekil de
  istemcide aynı mesaja çevrilir. Doğrulanmamış giriş → `email_not_confirmed` → `/verify-email`;
  kullanılmış/süresi dolmuş bağlantı → `#error_code=otp_expired` → dönüş sayfası açıklaması. Canlı
  duman 🔒 kontrol listesi G110."
- [ ] **§7.2af (yeni)** — "### 7.2ae …" bölümünün SONUNA, "## 8. Supabase Kurulumu" başlığından ÖNCE:
  "### 7.2af G110 — E-posta doğrulama zorunluluğu (YENİ, 2026-10-15)" + 6 madde: kararlar K-G110-1…6;
  yapılandırma (iki onay, Mailpit, `email_sent` yerel notu); DB kapısı (§4.3'e atıf, migration, pgTAP
  141, fikstür kuralı + bekçi); uygulama (`signUpOwner` sahte yanıt, `dogrulamaDonusAdresi`,
  `callback.tsx` `tur=eposta` + `otp_expired`, `login.tsx` `email_not_confirmed` → `/verify-email`);
  e2e (`helpers/mailpit.ts`, `yeniOkulKur` yönetici API, `temel-akis`, `eposta-dogrulama.spec.ts`);
  kapsam dışı (davetli/Google değişmez, istemci kapısı yok — GoTrue `email_confirmed_at` boş oturum
  vermez; D2/D4); 🔒 kontrol listesi dosya adı; rapor `docs/audit/110-eposta-dogrulama-zorunlulugu.md`.
- [ ] **§11.1 5a satırı** — "`/verify-email` (kayıt sonrası doğrulama bilgisi)" → "`/verify-email`
  (kayıt sonrası doğrulama bilgisi; G110: `email_not_confirmed` girişi de buraya düşer),
  `/auth/callback?tur=eposta` (G110 doğrulama dönüşü — başarı `/onboarding`, `otp_expired` açıklama)".
- [ ] **§11.2 #2** — "Sonra: e-posta doğrulama → `/onboarding`." → "Sonra: e-posta doğrulama (ZORUNLU,
  G110) → bağlantı `/auth/callback?tur=eposta&next=/onboarding` → `/onboarding`."
- [ ] **§19** — tablonun SONUNA satır: "| 2026-10-15 | **G110 — E-posta doğrulama zorunluluğu** (K-G110-1…6):
  yerel/CI iki onay açık (canlı parite), DB kapısı `eposta_dogrulanmis()` altı yardımcıda + pgTAP 141 +
  133 fikstür `email_confirmed_at` + bekçi; `signUpOwner` sessiz sahte yanıtı `user_already_exists`e
  çevirir; dönüş sayfası `tur=eposta` → `/onboarding`, `otp_expired` açıklama; `email_not_confirmed` →
  `/verify-email`; e2e Mailpit; 🔒 canlı Confirm email/phone teyidi + yerleşik e-posta sınırı (Resend) |
  Belgede "Açık" yazan canlı ayar doğrulanmamıştı, yerel kapalıydı; doğrulama açıkken üç çıkmaz vardı;
  kapı tek noktada (G43/G70 kalıbı) ve pgTAP ile ölçülür |".
- [ ] **`docs/runbooks/restore.md`** — "Site URL, Redirect URLs, Confirm email, Minimum password" →
  "Site URL, Redirect URLs, Confirm email, Confirm phone (G110 — sessiz yanıt dalı), Minimum password".
- [ ] **`emails/README.md`** — "Lokal geliştirmede bu adım GEREKMEZ …" paragrafının sonuna cümle:
  "G110: yerelde doğrulama zorunludur; gönderilen e-postalar Mailpit arayüzünde
  (`http://127.0.0.1:54324`) görünür, e2e bağlantıyı Mailpit API'sinden okur (`apps/web/e2e/helpers/
  mailpit.ts`)."
- [ ] **Kontrol listesi dosyası** — G108 kontrol listesi biçiminde (başlık, durum satırı, sade dil, her
  adımda tam yol/tıklama sırası): (1) canlı + dev projede Authentication → Providers → Email → "Confirm
  email" AÇIK; Phone sağlayıcı → "Confirm phone" değerini not et (Management API `GET
  https://api.supabase.com/v1/projects/<ref>/config/auth` → `mailer_autoconfirm` false, `sms_autoconfirm`
  değeri; kişisel erişim jetonu sohbete yazılmaz); (2) Redirect URLs `https://ilkadimportal.netlify.app/**`
  var mı; (3) e-posta servisi: yerleşik servis saatte 2 e-posta — zorunlu doğrulama bu sınıra bağlı;
  Resend + alan adı (§8.4) ve `emails/dogrulama.html` panele kopyalama (`emails/README.md` talimatı)
  öncelik; (4) SQL Editor salt okuma `select count(*) from auth.users where email_confirmed_at is null;`
  → 0 beklenir; (5) canlı duman: yeni adresle kayıt → e-posta → bağlantı → sihirbaz; mevcut adresle
  kayıt → açık mesaj; kullanılmış bağlantı → açıklama; doğrulanmamış hesapla giriş → doğrulama sayfası;
  (6) sonuçları Fable'a bildir (teknik-mimari §8.3 "Confirm phone" satırı canlı değerle güncellenir).
- [ ] **Kanıt:** `grep -c G110 teknik-mimari.md` → ≥ 7 (taban 0); `grep -c "### 7.2af" teknik-mimari.md`
  → 1; `grep -c "| Confirm phone |" teknik-mimari.md` → 1; `grep -c "prod davranışı DOĞRULANMADI"
  teknik-mimari.md` → 0 (taban 1); `grep -c "Confirm phone" docs/runbooks/restore.md` → 1; `grep -c
  54324 emails/README.md` → 1; `ls docs/superpowers/checklists/2026-10-15-g110-*` → 1; `tr -cd '\r' <
  docs/runbooks/restore.md | wc -c` = satır sayısı (CRLF; `emails/README.md` aynı); `teknik-mimari.md`
  CR 0; `npx vitest run tests/satir-atif-bekcisi.test.ts` yeşil (belge modunda yeni atıf satır numarası
  taşımaz).

### T9 — Kapı genişletmesi (K-G110-9): iki destek RPC'si, 141 ek iddialar, 123 başlığı (Sonnet-B)

**Files:** Modify: `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql` (LF; Koşu A'da
commit'lendi, push EDİLMEDİ — düzenlenebilir), `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql`
(LF), `supabase/tests/database/123_g79_yardimci_null.sql` (LF; YALNIZ başlık yorumu).

**Kaynak (Koşu A denetçisi):** `decide_support_write(uuid, boolean)` ve `end_support_session(uuid)` okul
sahibi/yönetici yetkisini doğrudan `organization_members`tan okuyor; alan boş U1 yine onay verebiliyor /
oturumu bitirebiliyor. Kullanıcı kararı K-G110-9 "Kapıyı bu ikisine de genişlet": YALNIZ okul dalına
`(select public.eposta_dogrulanmis())` eklenir; operatör dalları (`v_admin = auth.uid()`, `incident`) D4
gereği DEĞİŞMEZ (operatör `is_platform_admin` + MFA ile kapılıdır). G43 K1 okul-askı koşulu bu iki işlevde
önceden de yoktu — G110 kapsamı DIŞI, dokunulmaz. İkinci kaynak: Koşu A Sonnet-A açık bulgusu — 141,
`current_role` DESTEK alt sorgusundaki koşulu korumuyor (mutasyon 45/45 yaşadı). Üçüncü: 123 başlığı bayat.

- [ ] **Adım 1 — migration başlığı:** "Kapı DIŞI yollar (D4, bilinçli)" paragrafının ardına cümle: "K-G110-9
  (Koşu C): `decide_support_write` ve `end_support_session` OKUL sahibi/yönetici dalı da G110 koşulunu taşır;
  operatör dalları D4 kapsamında kalır." GERİ ALMA listesine iki satır (tam migration adıyla; dosya boyları
  1066 / 337, aralıklar aşmıyor):
  `--   --   decide_support_write(uuid, boolean): 20260828210000_g38_oturum_rpc.sql:210-256` ·
  `--   --   end_support_session(uuid):           20260901150000_g43_oturum_kasasi.sql:183-228`.
  Yorum yasakları (T1 ile aynı; grep ölçütleri yorum dahil ölçülür): yorumda `create or replace function`,
  `revoke all on function`, `grant ` (boşlukla), `not in (select`, `(select public.eposta_dogrulanmis())`,
  `set search_path = public` geçmez; satır numarası yalnız tam migration adıyla.
- [ ] **Adım 2 — migration sonuna bölüm 6 ve 7:** iki `create or replace function`; gövdeler kaynak
  migration'lardan BİREBİR (kendi yorumları dahil), tek fark okul dalı koşulu:

```sql
-- ════════════════════════════════════════════════════════════════════
-- 6. decide_support_write(p_id, p_approve) — G38 gövdesi + okul dalında G110 koşulu (K-G110-9).
-- ════════════════════════════════════════════════════════════════════
```
  `decide_support_write` içinde `if not (exists (select 1 from organization_members m where m.user_id =
  auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not
  coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)) then` satırı →
  `if not (exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id =
  v_org and m.status = 'active' and m.role in ('owner','admin')) and (select public.eposta_dogrulanmis()) and
  not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)) then  -- G110`
  (tek satır; başka hiçbir satır değişmez).

```sql
-- ════════════════════════════════════════════════════════════════════
-- 7. end_support_session(p_id) — G43 gövdesi + okul dalında G110 koşulu (K-G110-9).
-- ════════════════════════════════════════════════════════════════════
```
  `end_support_session` içinde `elsif exists (select 1 from organization_members m where m.user_id =
  auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not
  coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) then` satırı →
  `elsif exists (…aynı exists…) and (select public.eposta_dogrulanmis()) and not coalesce((select
  p.is_platform_admin from profiles p where p.id = auth.uid()), false) then  -- G110` (tek satır; `v_admin =
  auth.uid()` ve `incident` dalları AYNEN). ACL satırı YAZILMAZ (`create or replace` korur; iki işlev
  `authenticated` EXECUTE taşır — `90_g38_destek_oturumu.sql` has_function iddiaları, `95` paritesi).
- [ ] **Adım 3 — 141 Bölüm E genişlemesi (+6 → E9):** mevcut E1/E2/E3 bloklarının her birinin hemen ardına
  (aynı U5 aal2 claims altında) iki iddia: `is(public.current_role('11010101-1010-1010-1010-101010101011'),
  'owner', 'E4: U5 aal2 destek current_role owner')` ve `is((public.ef_rol_baglami('11010101-1010-1010-1010-
  101010101011'))->>'kaynak', 'destek', 'E5: U5 aal2 ef_rol_baglami kaynak destek')`; alan boşken `is(…,
  null::text, 'E6…')` ve `is(…->>'kaynak', null::text, 'E7…')`; geri doluyken `'owner'` (E8) ve `'destek'`
  (E9). Mevcut E1–E3 metinleri/sıraları değişmez (numaralar E1 E4 E5 / E2 E6 E7 / E3 E8 E9 biçiminde).
- [ ] **Adım 4 — 141 Bölüm G (yeni, F'den SONRA, `finish()`ten ÖNCE; 10 iddia):** postgres: `update
  support_sessions set write_requested = true where id = '11060101-0000-0000-0000-000000000001';` (karar
  bekleyen oturum). U1 alanı boşalt (postgres), authenticated U1 claims: G1 `throws_ok($$select
  public.decide_support_write('11060101-0000-0000-0000-000000000001', true)$$, 'P0001', 'yetkisiz', 'G1: U1
  alan bos decide_support_write yetkisiz')`; G2 `throws_ok($$select public.end_support_session('11060101-0000-
  0000-0000-000000000001')$$, 'P0001', 'yetkisiz', 'G2: U1 alan bos end_support_session yetkisiz')`; postgres:
  G3 `is((select write_decision from support_sessions where id = …), null::text, 'G3: karar yazilmadi')`, G4
  `ok((select ended_at from support_sessions where id = …) is null, 'G4: oturum kapanmadi')`. U1 geri dolu
  (postgres `now()`), authenticated U1: G5 `lives_ok(decide_support_write(…, true), 'G5: U1 geri dolu onay
  verir')`; postgres: G6 `is(write_decision, 'approved', …)`, G7 `is(write_decided_by, 'aaaaa110-0000-0000-
  0000-000000000001'::uuid, …)`; authenticated U1: G8 `lives_ok(end_support_session(…), 'G8: U1 geri dolu
  oturumu bitirir')`; postgres: G9 `is(ended_by, 'school', …)`, G10 `ok(ended_at is not null, …)`. K4: her
  negatifin (G1/G2) pozitif eşi (G5/G8) aynı dosyada; durum iddiaları (G3/G4 ↔ G6/G7/G9/G10) çift yönlü.
- [ ] **Adım 5 — 141 başlık + `plan(N)`:** "Bölüm sayıları" satırı `A12 · B19 · C6 · D3 · E9 · F2 · G10 = 61`;
  `select plan(61);` (N = iddia sayımı formülüyle doğrulanır); başlık yorumuna G bölümünün açıklaması
  (K-G110-9 ve Sonnet-A mutasyon bulgusu). Açıklama dizgeleri ASCII (`dogrulanmis`, `bos`).
- [ ] **Adım 6 — 123 başlığı (yalnız yorum):** "current_org_ids/current_teacher_class_ids/current_teacher_
  child_ids/current_guardian_child_ids kanonik (en son `create or replace`) gövdeleri: 20260920100000_g70_
  platform_sertlestirme_crud.sql:53-90 (öğretmen/veli) + 20260901100000_g43_askiya_alma.sql:24-38
  (current_org_ids)." cümlesi → "… kanonik (en son `create or replace`) gövdeleri G110'dan beri
  20261015100000_g110_eposta_dogrulama_kapisi.sql:62-81 (current_org_ids) ve
  20261015100000_g110_eposta_dogrulama_kapisi.sql:190-230 (üç org-agnostik yardımcı); önceki tanımlar
  20260920100000_g70_platform_sertlestirme_crud.sql:53-90 (öğretmen/veli) + 20260901100000_g43_askiya_alma.sql:26-43
  (current_org_ids; eski metindeki aralık yanlıştı)." (DÜZELTME Koşu C: planın ilk sürümü '24-38' yazdırıyordu —
  `grep -c "24-38" → 0` ölçütüyle çelişirdi — ve ':<NN-NN>' çıplak atıf olurdu; kart iki aralığı tam migration
  adıyla ve migration'ın son hâlinden ölçerek yazdı. Koşu D T11 başlık yorumuna satır eklediğinden aralıklar orada
  yeniden ölçülür.) Yalnız `--` satırları değişir;
  iddialar ve fikstür DEĞİŞMEZ.
- [ ] **Adım 7 — kanıt:** Y = migration: `grep -c "create or replace function" Y` → 9 (taban 7); `grep -cF
  "(select public.eposta_dogrulanmis())" Y` → 10 (taban 8); `grep -c "revoke all on function" Y` → 1; `grep -c
  "grant " Y` → 0; `grep -c "not in (select" Y` → 0; `grep -c "set search_path = public" Y` → 9; `tr -cd '\r'
  < Y | wc -c` → 0; birebirlik: `diff <(sed -n '210,256p' supabase/migrations/20260828210000_g38_oturum_rpc.sql)
  <(sed -n '/^create or replace function public.decide_support_write/,/^\$\$;/p' Y)` → yalnız 1 değişen satır
  (`c`), `diff <(sed -n '183,228p' supabase/migrations/20260901150000_g43_oturum_kasasi.sql) <(sed -n
  '/^create or replace function public.end_support_session/,/^\$\$;/p' Y)` → yalnız 1 değişen satır. 141:
  `grep -c "^select plan(61);" 141` → 1; iddia sayımı formülü = 61; `grep -c decide_support_write 141` ≥ 2;
  `grep -c end_support_session 141` ≥ 2; `grep -c "current_role(" 141` ≥ 6; CR 0. 123: `git diff -U0 --
  supabase/tests/database/123_g79_yardimci_null.sql | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | grep -vc
  '^[+-]--'` → 0 (yalnız yorum satırları); `grep -c "24-38" 123` → 0 (taban 1); `grep -c
  20261015100000_g110 123` ≥ 1 (taban 0); CR 0. Sonnet veritabanı KOŞMAZ; denetçi `db reset` → `test db`
  Files=146 Result PASS (141 61/61; 90, 94, 118, 123, 139 yeşil) + mutasyon: migration'daki `current_role`
  destek alt sorgusu G110 satırı kaldırılınca 141 KIRMIZI (begin…rollback sondası).

### T10 — Tekrar gönderilen doğrulama bağlantısının dönüş adresi (Koşu B Fable bulgusu 3; Sonnet-A)

**Files:** Modify: `apps/web/src/features/auth/api.ts` (CRLF), `apps/web/tests/features/auth-api-signup.test.ts`
(LF).

**Kaynak:** `resendSignupEmail` `supabase.auth.resend({ type: 'signup', email })` çağırır, `options.emailRedirectTo`
vermez → GoTrue `redirect_to`yu Referer kökünden alır. Fable tarayıcı turu (2026-10-15) ölçtü: tekrar gönderilen
bağlantının `redirect_to`su `http://localhost:4173/` (kayıt e-postasınınki `/auth/callback?tur=eposta&next=/
onboarding`); kullanıcı `/no-organization`a iner, "Okulunu Kur" ile bir ek adımda sihirbaza geçer; süresi
dolmuş tekrar-gönderim bağlantısı e-posta modu açıklamasını göstermez. K-G110-4 bu yolu da kapsar.

- [ ] **Adım 1 — test (KIRMIZI):** `auth-api-signup.test.ts` mock fabrikası `{ signUp: vi.fn(), resend: vi.fn() }`;
  yeni `describe('resendSignupEmail — dönüş adresi (G110 T10)')` iki `it`: (1) `resend` `{ type: 'signup', email,
  options: { emailRedirectTo: dogrulamaDonusAdresi() } }` ile TEK kez çağrılır (`toHaveBeenCalledWith`); (2)
  GoTrue hatası olduğu gibi fırlatılır (`rejects.toBe`). `it(` 6 → 8.
- [ ] **Adım 2 — `api.ts`:** `resendSignupEmail` gövdesi `supabase.auth.resend({ type: 'signup', email, options:
  { emailRedirectTo: dogrulamaDonusAdresi() } })`; üstüne G110 T10 yorumu (tekrar gönderilen bağlantı da
  sihirbaza iner; Referer kökü ölçümü). `dogrulamaDonusAdresi` tanımı `resendSignupEmail`den ÖNCE olmalı
  (zaten `signUpOwner` üstünde). Başka satır değişmez.
- [ ] **Adım 3 — kanıt:** `grep -cF "emailRedirectTo: dogrulamaDonusAdresi()" apps/web/src/features/auth/api.ts`
  → 2 (taban 1); `npx vitest run tests/features/auth-api-signup.test.ts tests/routes/verify-email.test.tsx
  tests/routes/register.test.tsx` → 8 + 10 + 13 yeşil; `npx tsc --noEmit` 0; `tr -cd '\r' < …api.ts | wc -c` =
  `wc -l`; `grep -c "^\s*it(" …auth-api-signup.test.ts` → 8.

**Koşu C kabul (Fable kapısı):** `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx -y supabase@2.116.0 db
reset` → `test db` 146/146 (141 61 iddia; toplam 7 160) → `VITE_GOOGLE_GIRIS=1 npm run build` (G109 dersi: `giris-google` spec'i bayraksız build'de kırmızı) + önizleme
yenileme → tüm e2e 34 spec / 64 test (`npx playwright test --config=e2e/playwright.config.ts`; DÜZELTME Koşu C — plan
'32/32' yazıyordu, taban 33 spec / 61 test) → tam vitest (516 dosya; yeni vitest dosyası YOK — 9 560 → 9 563: K1 +1,
T10 +2; DÜZELTME Koşu C — plan '516 + 1 dosya' yazıyordu) → `satir-atif-bekcisi` 0/0/0 · Mailpit ölçümü: tekrar gönderilen bağlantının `redirect_to`su
`/auth/callback?tur=eposta&next=/onboarding` · `git diff --numstat` yalnız kapsam + `??` üç yeni dosya.
Commit: `feat(g110): Koşu C — …`.

## 5b. Koşu D — Koşu C düşük bulguları: yorumlar, DB yorumu, CLAUDE.md kuralı, §19 satırı

**Onay (K-G110-12, 2026-10-16):** soru "Koşu C kabul edildi ve commit'lendi. Düşük bulgular için Koşu D (yalnız yorum, veritabanı yorumu, CLAUDE.md cümlesi ve §19 satırı; davranış değişikliği yok) başlatılsın mı?" — kullanıcı yanıtı birebir "Onayla, Koşu D'yi başlat (Recommended)". Koşu C commit `54f108ca`, plan kaydı `10683c19`.

**Kaynak:** Koşu C denetçisi (`wf_989a3929-3ea`, kabul tur 0) 4 düşük bulgu bıraktı; düşük bulgu düzeltme turu
açmaz, bu yüzden Sonnet'e düşen ikisi Koşu C'de giderilmedi: (1) Sonnet-B — migration Bölüm 1 başlık yorumu
("Yalnız altı DEFINER yardımcı çağırır") ve `comment on function public.eposta_dogrulanmis()` metni ("Yalniz
uyelik yardimcilarinin icinden cagrilir") K-G110-9'dan sonra eksik: iki destek RPC'si de bu yardımcıyı çağırıyor.
Migration push edilmedi, düzeltme ucuz; push sonrası DB yorumu ancak yeni bir migration'la düzelir. (2) Sonnet-A —
`kurulum.ts`te iki yorum hâlâ "yeniOkulKur signup meta verisi" diyor; hesap artık yönetici API'siyle açılıyor,
meta veri `user_metadata`. (3) Fable — CLAUDE.md G110 kuralı yalnız altı yardımcıyı anıyor (Koşu C'de YASAK
dosyaydı). (4) Fable — plan sayı/metin kusurları (§7 Koşu C kaydıyla düzeltildi; Koşu D'ye düşmez). Denetçinin
kapsam dışı notu: `kurulum.ts` başlığındaki "temizlik GEREKTİRMEZ" cümlesi G65 teardown'undan beri bayat — aynı
dosya, aynı tür (yorum), T12'ye alındı. temel-akis'teki çıplak `page.getByText` (sihirbaz/panel adımları, G110
öncesi kod) KAPSAM DIŞI kalır (ayrı süpürme). Koşu D yalnız yorum, DB yorumu ve belge satırı değiştirir; davranış
değişikliği YOKTUR (hiçbir kod satırı değişmez) — bu yüzden Fable kapısında tam e2e ve tam vitest yerine hedefli
kapılar koşulur (Koşu C kapısının ölçümleri geçerli kalır).

**Ortak kurallar:** Depo dosyaları YALNIZ Edit (önce Read; CRLF dosyada satır sonu korunur). Yorumda satır
numarası yazılmaz (migration atfı tam adla serbest). Sonnet `db reset` / `test db` / build / e2e KOŞMAZ. Dosya
kesişimi yok: T11 = migration + 123 + CLAUDE.md + teknik-mimari.md; T12 = yalnız kurulum.ts. Ortam: 4173
önizlemesi Koşu C build'ini (commit `54f108ca`) sunar; yerel yığın iki onay AÇIK; Mailpit çalışıyor.

### T11 — migration yorumları + DB yorumu + 123 aralıkları + CLAUDE.md G110 kuralı + §19 satırı (Sonnet-B)

**Files:** Modify: `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql` (LF, 331 satır, CR 0;
push EDİLMEDİ — düzenlenebilir), `supabase/tests/database/123_g79_yardimci_null.sql` (LF, 147 satır; YALNIZ
başlık yorumu), `CLAUDE.md` (LF, 315 satır, CR 0; yalnız G110 maddesi), `teknik-mimari.md` (LF, 8 747 satır,
CR 0; yalnız §19 G110 satırı).

- [ ] **Adım 1 — migration Bölüm 1 başlık yorumu:** bugünkü iki satır ("… initplan sarmalayıcısı. Yalnız altı
  DEFINER yardımcı" / "çağırır (sahip postgres → EXECUTE örtük); API rollerine EXECUTE verilmez.") şu ÜÇ
  satır olur (birebir; dosya 331 → 332 satır):

```sql
--    `(select auth.uid())` initplan sarmalayıcısı. Yalnız altı DEFINER üyelik yardımcısı ve
--    iki destek RPC'si (decide_support_write, end_support_session — K-G110-9) çağırır
--    (sahip postgres → EXECUTE örtük); API rollerine EXECUTE verilmez.
```

  Yorum yasakları T9 ile aynı (`create or replace function`, `revoke all on function`, `grant `, `not in
  (select`, `(select public.eposta_dogrulanmis())`, `set search_path = public` yorumda geçmez).
- [ ] **Adım 2 — DB yorumu:** `comment on function public.eposta_dogrulanmis() is '…';` satırı birebir şu olur
  (tek satır; kesme işareti YOK; mevcut `—` kalır):

```sql
comment on function public.eposta_dogrulanmis() is 'G110 — cagiranin e-postasi dogrulanmis mi (auth.users.email_confirmed_at). Yalniz uyelik yardimcilari ile decide_support_write ve end_support_session icinden cagrilir; API rollerine EXECUTE yok.';
```

- [ ] **Adım 3 — 123 başlığı:** migration'ın SON hâlinde `grep -n 'create or replace function public.current_' Y`
  ve `grep -n '^\$\$;' Y` ile iki aralık ölçülür: `current_org_ids` (create satırı → onu izleyen ilk `$$;`) ve
  `current_guardian_child_ids` create satırı → `current_teacher_child_ids` gövdesinin `$$;` satırı; 123'teki
  `…kapisi.sql:62-81` ve `…kapisi.sql:190-230` atıfları ölçülen değerlerle değiştirilir (Adım 1 tam bir satır
  eklediğinden beklenen 63-82 / 191-231 — yine de ölçülür). Yalnız `--` satırları değişir; iddialar, fikstür ve
  `plan(10)` DEĞİŞMEZ.
- [ ] **Adım 4 — CLAUDE.md G110 maddesi:** "`current_teacher_child_ids`). Bu yardımcılardan birini yeniden kuran
  HER migration koşulu korur (bekçi `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql`)." cümlesi →
  "`current_teacher_child_ids`) ve K-G110-9 ile iki destek RPC'sinin okul sahibi/yönetici dalında
  (`decide_support_write`, `end_support_session`; operatör dalları kapı dışı — D4). Bu sekiz işlevden birini
  yeniden kuran HER migration koşulu korur (bekçi `supabase/tests/database/141_g110_eposta_dogrulama_kapisi.sql`;
  Bölüm G iki RPC'yi ölçer)." Satırlar komşu satırlar gibi ~100 karakterde kırılır; maddenin diğer cümleleri ve
  dosyanın başka hiçbir satırı değişmez.
- [ ] **Adım 5 — teknik-mimari §19 G110 satırı** (tablo satırı, TEK satır kalır; CR 0): satırın başındaki
  "| 2026-10-15 | **G110 — E-posta doğrulama zorunluluğu** (K-G110-1…6; Sürüm 2: K-G110-9 (iki destek RPC'si
  okul dalı)): yerel/CI iki onay açık" parçası şu olur, satırın geri kalanı AYNEN:
  "| 2026-10-15 | **G110 — E-posta doğrulama zorunluluğu KAPANDI (yerel `dev`, push yok; rapor
  `docs/audit/110-eposta-dogrulama-zorunlulugu.md`)** (K-G110-1…12; koşular A `e97a238e` · B `ec152e31` ·
  C `54f108ca` · D kapanışta; kapılar: tam vitest 516 dosya / 9 563 test · pgTAP 146 dosya / 7 160 test ·
  e2e 34 spec / 64 test · lint 0 · bayraklı build 0 · giriş paketi 249,34 KB ≤ 260 · atıf 0/0/0;
  Sürüm 2: K-G110-9 (iki destek RPC'si okul dalı)): yerel/CI iki onay açık".
- [ ] **Kanıt (T11):** Y = migration: `grep -c "comment on function" Y` → 1 (taban 1); `grep -cF
  "decide_support_write ve end_support_session icinden" Y` → 1 (taban 0); `grep -c "Yalniz uyelik
  yardimcilarinin icinden" Y` → 0 (taban 1); `grep -cF "iki destek RPC'si (decide_support_write,
  end_support_session — K-G110-9) çağırır" Y` → 1 (taban 0); değişmeyen sayımlar: `grep -c "create or replace
  function" Y` 9 · `grep -cF "(select public.eposta_dogrulanmis())" Y` 10 · `grep -c "revoke all on function" Y`
  1 · `grep -c "grant " Y` 0 · `grep -c "not in (select" Y` 0 · `grep -c "set search_path = public" Y` 9; CR 0;
  `git diff -U0 -- Y | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | grep -v '^[+-]--' | wc -l` → 2 (yalnız eski
  ve yeni `comment on function` satırı); yorum satırlarında yasaklı ifade 0. 123: `git diff -U0 -- 123 | grep -E
  '^[+-]' | grep -vE '^(\+\+\+|---)' | grep -vc '^[+-]--'` → 0; aralıklar `sed -n '<a>p;<b>p;<c>p;<d>p' Y` ile
  doğrulanır (a ve c `create or replace function public.current_…` satırları, b ve d `$$;`); CR 0. CLAUDE.md:
  `grep -c decide_support_write CLAUDE.md` → 1 (taban 0), `grep -c end_support_session CLAUDE.md` → 1 (taban 0),
  `git diff --numstat -- CLAUDE.md` yalnız G110 maddesinin satırları, CR 0. teknik-mimari.md: `grep -c '^| 2026-10-15
  | \*\*G110' teknik-mimari.md` → 1 (taban 1), `grep -c 'G110 — E-posta doğrulama zorunluluğu KAPANDI'
  teknik-mimari.md` → 1 (taban 0), `git diff --numstat -- teknik-mimari.md` → 1/1, CR 0. Sonnet koşar: `npx vitest
  run tests/satir-atif-bekcisi.test.ts tests/migration-not-in-guard.test.ts tests/pgtap-fikstur-eposta-bekcisi.test.ts
  tests/shared/audit-actions.test.ts tests/platform-sabit-sql-paritesi.test.ts` yeşil; `node
  .claude/araclar/satir-atif-tara.js --ozet` ve `--belgeler --ozet` işaretsiz 0. Denetçi (zorunlu): `npx -y
  supabase@2.116.0 db reset` → `npx -y supabase@2.116.0 test db` Files=146 Result PASS; `docker exec
  supabase_db_anaokulu psql -U postgres -Atc "select obj_description('public.eposta_dogrulanmis()'::regprocedure)"`
  çıktısı `decide_support_write` ve `end_support_session` içerir.

### T12 — `kurulum.ts` bayat yorumlar (Sonnet-A)

**Files:** Modify: `apps/web/e2e/helpers/kurulum.ts` (CRLF 1449/1449; YALNIZ `//` yorum satırları değişir).

- [ ] **Adım 1 — dosya başı, "temizlik GEREKTİRMEZ" (G65'ten beri bayat):** "Rastgele e-posta
  (`e2e+<Date.now()>@ornek.test`) — testler tekrar-koşulabilir, temizlik GEREKTİRMEZ (yalnız lokal dev DB; `npx
  supabase db reset` zaten sıfırlar, repo bu betiklerin ürettiği hiçbir veriyi SAKLAMAZ)." → "Rastgele e-posta
  (`e2e+<Date.now()>@ornek.test`; desen `E2E_EPOSTA_DESENI`, helpers/fikstur-deseni.ts) — testler
  tekrar-koşulabilir; koşu sonunda `global-teardown.ts` (G65) bu desene uyan hesapları ve okullarını siler, yerel
  `npx supabase db reset` zaten sıfırlar, repo bu betiklerin ürettiği hiçbir veriyi SAKLAMAZ." (satır kırılımı
  komşu satırlar gibi ~75 karakter; `//` öneki her satırda).
- [ ] **Adım 2 — dosya başı G108 notu:** "G108: giriş sonrası hukuki onay kapısı nedeniyle yeniOkulKur signup meta
  verisi kayıt kanalını ve güncel iki sürümü surumler.ts'ten taşır (yoksa her e2e hesabı ilk girişte onay ekranına
  düşer)." → "G108: giriş sonrası hukuki onay kapısı nedeniyle yeniOkulKur'un hesap meta verisi (`user_metadata`;
  G110'dan beri hesap yönetici API'siyle doğrulanmış açılır) kayıt kanalını ve güncel iki sürümü surumler.ts'ten
  taşır (yoksa her e2e hesabı ilk girişte onay ekranına düşer)."
- [ ] **Adım 3 — `hukukiOnaylariSil` üstündeki yorum:** "`yeniOkulKur` signup meta verisi iki güncel sürümü
  taşıdığından" → "`yeniOkulKur`'un hesap meta verisi (`user_metadata`) iki güncel sürümü taşıdığından".
- [ ] **Kanıt (T12):** K = kurulum.ts: `git diff -U0 -- K | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | grep -vc
  '^[+-]\s*//'` → 0 (yalnız yorum satırları); `grep -c 'signup meta' K` → 0 (taban 2); `grep -c 'GEREKTİRMEZ' K`
  → 0 (taban 1); `grep -c 'global-teardown' K` → 1 (taban 0); `grep -c 'E2E_EPOSTA_DESENI' K` → 1 (taban 0);
  `grep -c 'user_metadata' K` → 4 (taban 2 — iki kod satırı); `grep -c auth/v1/signup K` → 1, `grep -c
  auth/v1/admin/users K` → 2, `grep -c enable_confirmations K` → 1 (yorumlar bu dizgeleri İÇERMEZ); `grep -c
  "legal_kanal: 'register'" K` → 2 (taban 2); `tr -cd '\r' < K | wc -c` = `wc -l < K` (CRLF korunur); `npx tsc
  --noEmit` 0; `npx vitest run tests/legal-sql-paritesi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts
  tests/e2e-fikstur-deseni.test.ts tests/satir-atif-bekcisi.test.ts` yeşil; e2e KOŞMAZ (Fable kapısında
  `ayarlar-yonlendirme` + `eposta-dogrulama` spec'leri).

**Koşu D kabul (Fable kapısı):** `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx -y supabase@2.116.0 db reset` →
`test db` 146/7 160 PASS · DB yorumu `obj_description` iki RPC adını içerir · hedefli vitest (satir-atif,
legal-sql-paritesi, e2e-import-zinciri, e2e-fikstur-deseni, migration-not-in-guard, pgtap-fikstur-eposta-bekcisi,
audit-actions, platform-sabit-sql-paritesi) yeşil · araç üç mod işaretsiz 0 · e2e `ayarlar-yonlendirme.spec.ts` +
`eposta-dogrulama.spec.ts` yeşil (mevcut 4173 build'i; kod satırı değişmedi) · `git diff --numstat` yalnız 5 yol
(yorum/belge) · satır sonları korunur · commit `docs(g110): Koşu D — …`. Tam e2e / tam vitest Koşu C kapısındaki
ölçümle geçerli (davranış değişikliği yok).

## 6. Kapanış (Fable)

- Rapor `docs/audit/110-eposta-dogrulama-zorunlulugu.md` (§1 kararlar, §2 yapılanlar, §3 koşular, §4
  kapılar, §5 devirler / Fable bulguları / dersler, §6 tarayıcı turu, §7 🔒 adımlar); hafıza (`g110-…`
  + MEMORY.md satırı); commit `docs(g110): …`. Push toplu push politikasına göre ayrı karar.

## 7. Koşu kayıtları

(Her koşu bitince Fable yazar: `wf_` kimliği, tur sayısı, devirler, Fable bulguları, kapı değerleri,
commit.)

### Koşu A — `wf_299eb1b5-cae` (2026-10-15) — KABUL, tur 0, devir 0

- Bölme: Sonnet-A = T1 + T2 (migration + 141), Sonnet-B = T3 + T4 (133 fikstür + bekçi + config + CLAUDE.md).
  4 ajan, ≈ 1,30 M token, 72 dk. Bölme Opus'u planın T3 betiğini düzeltti (VALUES içi yorum atlama) ve iki
  kabul ölçütünü ölçümle düzeltti (91_g39 3/7; config.toml CRLF 494/494) — kullanıcıya bildirildi.
- Denetçi kanıtı: `db reset` → `test db` Files=146, Tests=7144 PASS; tsc 0; hedefli vitest 119/119; tam vitest
  515/9 541; pg_proc: yedi işlev STABLE/DEFINER/`search_path=public`, altı yardımcının ACL'si korundu,
  `eposta_dogrulanmis` yalnız `postgres`; mutasyon sınaması 8 koşul noktasından 7'si 141 ile korunuyor;
  migration gövdeleri kaynaklarıyla birebir (yalnız G110 satırları).
- Fable kapısı: tsc 0 · lint 0 · `db reset` → `test db` 146/7 144 PASS · bekçiler 119/119 · numstat 133 dosya
  763/763, +`email_confirmed_at` 169, eksik kolon 0 · eol 72 w/crlf / 73 w/lf · `git diff --check` boş ·
  yığın `stop` + `start` → `GOTRUE_MAILER_AUTOCONFIRM=false`. Commit `e97a238e`.
- Fable bulguları (4): (1) orta — `decide_support_write(uuid, boolean)` ve `end_support_session(uuid)`
  sahip/yönetici yetkisini doğrudan `organization_members`tan okuyor, altı yardımcıdan geçmiyor (G43 K1 okul
  askı koşulunu da taşımıyor — önceden var); denetçi sondası: alan boş U1 yine onay verebiliyor / oturumu
  bitirebiliyor. Pratik risk düşük (GoTrue doğrulanmamış hesaba oturum vermez); karar kullanıcıda
  (K-G110-9). (2) orta — T4 config.toml ölçütü "→ 0" yanlıştı (yukarıda düzeltildi). (3) orta — T3 91_g39
  "1/1" ve ilk betik yanlıştı (yukarıda düzeltildi). (4) düşük — `123_g79_yardimci_null.sql` başlık yorumu
  bayat (kanonik gövde artık G110 migration'ında; `current_org_ids` aralığı 24-38 yerine 26-43).
- Sonnet-A'ya açık bulgu (orta, kabulü engellemedi): 141, `current_role` DESTEK alt sorgusundaki koşulu
  korumuyor (mutasyon 45/45 yaşadı); Bölüm E'ye U5 aal2 ile `current_role(A)` üçlüsü (owner → null → owner)
  gerekir. (1), (4) ve bu bulgu birlikte ele alınır: K-G110-9'a göre Koşu C'ye T9 olarak eklenir.
- Sonnet-A kapsam dışı notu: `supabase/perf/g60_audit_kapsam_olcum.sql` bir `auth.users` satırını
  `email_confirmed_at` olmadan ekliyor (bekçi `supabase/tests/**` tarar; perf betiği taramanın dışında;
  `admin_*` RPC'leri kapı dışı olduğundan etkilenmiyor olabilir — doğrulanmadı).
- Ortam notu (bölme Opus'u): config değişikliği + yığın yeniden başlatması sonrası e2e `yeniOkulKur`
  (`auth/v1/signup`) Koşu C'ye dek KIRMIZIDIR — Koşu B kapısında e2e koşulmaz; Koşu C bitmeden push yok.
- Kullanıcı kararları (2026-10-15, birebir): K-G110-9 "Kapıyı bu ikisine de genişlet (Recommended)" → T9;
  K-G110-10 "Onaylıyorum (Recommended)" (config.toml CRLF ve 91_g39 3/7 ölçüt düzeltmeleri).

### Koşu B — `wf_e8a5edcb-911` (2026-10-15) — KABUL, tur 0, devir 0

- Bölme: Opus T5'i ikiye böldü — Sonnet-A = `api.ts` + yeni `auth-api-signup.test.ts`; Sonnet-B = `messages.ts`
  + `auth-messages.test.ts` + T6 (üretici ile tüketici aynı Sonnet'te). 4 ajan, ≈ 1,02 M token, 45 dk.
- Denetçi kanıtı: tsc 0; T5 testleri 48, T6 testleri 107; bekçiler 163; gerileme 35; komşu auth rotaları 125;
  tam vitest 516/9 560; kırmızı-önce bağımsız yeniden üretildi (11 kırmızı / 118 yeşil); yeni test dosyası
  plan bloğuyla bayt bayt aynı; satır sonları korundu.
- Fable kapısı: scope 8 + 1 · tsc 0 · lint 0 · hedefli vitest 12 dosya / 309 · `npm run build` 0 · giriş
  paketi 249,34 KB ≤ 260 · tarayıcı turu (Playwright MCP, `vite preview` 4173, Mailpit): kayıt → `/verify-email`
  (kişisel açıklama + tekrar gönder) · tekrar gönder → toast · kayıt e-postası `redirect_to` =
  `/auth/callback?tur=eposta&next=/onboarding` · ilk bağlantı tekrar gönderimle geçersizleşti → e-posta modu
  hata sayfası ("Doğrulama tamamlanamadı" + süresi dolmuş metni + "Girişe dön", hash temizlendi) · tekrar
  gönderilen bağlantı (`redirect_to` = site kökü) → oturum → `/no-organization` → "Okulunu Kur" → `/onboarding`
  "Okul Bilgileri" · `/register` seed `demo-mudur@ornek.local` → "Bu e-posta ile bir hesap zaten var."
  (Mailpit 0 e-posta) · doğrulanmamış hesapla `/login` → `/verify-email`. Commit `ec152e31`.
- Fable bulguları (3, düşük): (1) plan ölçütlerinde `it.each` vakaları sayılmamıştı (43 → 48, 105 → 107) ve
  `AuthApiError` / `otp_expired` grep ölçütleri planın kendi yorumlarıyla çelişiyordu (yukarıda düzeltildi);
  (2) plan metni: `:4173` yorum biçimi satır-atıf bekçisini kırardı, (f) testinin hash'i Google modunda
  `iptal`e düşerdi, Review Focus 4 "Beni hatırla" işaretsiz hiçbir şey ölçmezdi (kartlar düzeltti, plan
  güncellendi); (3) `resendSignupEmail` dönüş adresi vermiyor — turda ölçüldü, Koşu C T10.
- Not: GoTrue tekrar gönderimde önceki doğrulama bağlantısını geçersiz kılar (ilk bağlantı `otp_expired`);
  e2e Mailpit yardımcısı EN YENİ e-postayı okur. `/no-organization`daki `get_my_support_session` 400'ü
  G110 öncesi davranış (platform dışı hesapta RPC `yetkisiz`, istemci yakalar).

### Koşu C — `wf_989a3929-3ea` (2026-10-15/16) — KABUL, tur 0, devir 0

- Bölme: plan ataması aynen — Sonnet-A = T7 + T10 (6 yol), Sonnet-B = T9 + T8 (7 yol); 13 kapsam yolunun tamamı,
  kesişim yok. 4 ajan, ≈ 1,31 M token, 66 dk. Bölme Opus'u sayıları ölçümle düzeltti (e2e bekçileri çalışma zamanı
  44 test; e2e tabanı 33 spec / 61 test → 34 / 64; tam vitest 516 / 9 560 → 9 563, yeni vitest dosyası yok; pgTAP
  146 / 7 160) ve plan çelişkilerini kartlarda çözdü (T9 Adım 6'daki '24-38' ve ':<NN-NN>' biçimi; T8 "⚠ … iki
  satır" aslında dört satır; T7 Adım 3 başlık paragrafı; kurulum.ts bayat yorumlar) — hepsi plana işlendi
  ("DÜZELTME Koşu C" notlarıyla).
- Denetçi kanıtı: kapsam 13 yol = kartlar, `git diff --check` boş; `db reset` → `test db` Files=146, Tests=7160
  PASS (141 61/61; 90, 94, 118, 123, 139 yeşil); mutasyon sondaları rollback içinde: `current_role` destek alt
  sorgusundan G110 koşulu kalkınca E6 kırmızı; eski decide/end gövdeleriyle G1–G5 + G8 kırmızı (kırmızı-önce);
  `ef_rol_baglami` erken dönüşü kalkınca B9 + E7 kırmızı; canlı tanımlar sağlam (`pg_get_functiondef`, proacl:
  decide/end `authenticated=X` korundu, `eposta_dogrulanmis` yalnız postgres); iki RPC gövdesi kaynakla birebir
  (tek `24c24`); 141'deki 45 iddia birebir ve sırayla; T10 kırmızı-önce HEAD api.ts'e karşı yeniden üretildi
  (1 kırmızı / 7 yeşil), hedefli 31/31; GoTrue'ya doğrudan resend sondası `redirect_to`yu koruyor; T7 kodu plan
  bloklarıyla birebir, iki spec + `ayarlar-yonlendirme` 5/5 (yeniOkulKur'un yeni yolu); T8 ölçütleri (G110 19,
  `### 7.2af` 1, `| Confirm phone |` 1, CRLF/LF korundu); tsc 0, lint 0, tam vitest 516 / 9 563, atıf aracı üç
  mod 0.
- Fable kapısı: scope 10 değişen + 3 yeni (`git status`, numstat) · eol korundu (CRLF 5 / LF 5; yeni 3 LF, CR 0) ·
  `git diff --check` boş · tsc 0 · lint 0 · `db reset` → `test db` 146 dosya / 7 160 test PASS · `VITE_GOOGLE_GIRIS=1
  npm run build` 0 · giriş paketi 249,34 KB ≤ 260 · önizleme 4173 yeni build'i sunuyor (`index-D8bqFdVW.js`) · tam
  e2e 34 spec / 64 test yeşil (6,7 dk; teardown 37 okul / 55 hesap) · tam vitest 516 dosya / 9 563 test (122 s) ·
  atıf aracı 0/0/0 · Mailpit ölçümü gerçek uygulamada (yeni build, e2e deseni dışı `kapi-g110c+…@ornek.test`):
  `/register` → `/verify-email` → "Doğrulama e-postasını tekrar gönder" → iki e-posta (kayıt 21:33:08, tekrar
  21:33:21), ikisinde de `redirect_to = http://localhost:4173/auth/callback?tur=eposta&next=%2Fonboarding`;
  tekrar gönderilen bağlantı tarayıcıda → `/auth/callback?tur=eposta&next=%2Fonboarding` → `/onboarding` "Okul
  Bilgileri" (K-G110-4 tekrar gönderim yolunda da sağlandı; Koşu B turunda site köküne iniyordu). Konsolda yalnız
  G110 öncesi `get_my_support_session` 400 (Koşu B kaydındaki gibi, istemci yakalar). Commit `54f108ca`.
- Düşük bulgular (4; kabulü etkilemedi, düşük bulgu düzeltme turu açmaz): (1) Sonnet-B — migration Bölüm 1 yorumu
  ve `comment on function public.eposta_dogrulanmis()` metni iki destek RPC'sini anmıyor; (2) Sonnet-A —
  kurulum.ts'te iki yorum hâlâ "yeniOkulKur signup meta verisi"; (3) Fable — CLAUDE.md G110 kuralı iki RPC'yi
  kapsamıyor (Koşu C'de yasak dosya); (4) Fable — plan sayı/metin kusurları (bu kayıtla düzeltildi). (1)–(3) → §5b
  Koşu D (T11 / T12); kullanıcı kararı K-G110-12.
- Kapsam dışı (denetçi; düzeltilmedi): temel-akis sihirbaz/panel adımlarında çıplak `page.getByText` (G110 öncesi
  kod, ayrı süpürme); kurulum.ts "temizlik GEREKTİRMEZ" cümlesi G65 teardown'undan beri bayat (T12'ye alındı).
  Ortam: denetçinin e2e teardown'u Fable'ın Koşu B tur hesaplarını silmişti (Mailpit iletileri duruyor); Fable
  ölçüm hesabı e2e deseni dışında, bir sonraki `db reset` siler. Sonnet-A'nın scratchpad doğrulaması: yeni
  `yeniOkulKur` yolu gerçek yığında `user_legal_acceptances`a iki satır yazıyor (G108 onay kapısı aşılıyor).

### Koşu D — `wf_1febfe9b-724` (2026-10-16) — KABUL, tur 0, devir 0

- Bölme: plan ataması aynen — Sonnet-A = T12 (kurulum.ts), Sonnet-B = T11 (migration + 123 + CLAUDE.md + teknik-mimari.md);
  kesişim yok. 4 ajan, ≈ 0,72 M token, 31 dk. Bölme Opus'u planın bütün tabanlarını HEAD `e4613758`'de yeniden ölçtü (sayı
  düzeltmesi yok; "EKSİK BEKÇİ: yok") ve iki kart netleştirmesi yaptı (CLAUDE.md beş satırlık kırılım + kuyruk kısıtı; §19
  önek/kuyruk ölçümü `diff <(git show HEAD:…)` ile).
- Denetçi kanıtı: kapsam 5 yol = kartlar, `??` yok; migration başlık üç satırı ve DB yorumu kart metniyle bayt düzeyinde aynı,
  332 satır, değişmeyen sayımlar 9/10/1/0/0/9, yorum dışı diff yalnız `comment on function` (2 satır); 123 aralıkları `sed`
  ile doğrulandı (63-82 / 191-231), yorum dışı diff 0; CLAUDE.md birleşik cümle kartla aynı, damga satırı değişmedi;
  teknik-mimari §19 öneki birebir, kuyruk özdeş, 4 sütun; kurulum.ts CRLF 1453/1453, yorum dışı diff 0, yorumsuz TypeScript
  transpile çıktısı HEAD ile özdeş (kod değişmedi), sayımlar 0/0/1/1/4 ve değişmeyenler 1/2/1/2; tsc 0; vitest bekçileri 8 dosya /
  189 test + `audit-katalog-dokuman-paritesi` 2; atıf aracı 0/0/0 (300 / 7 / 8 822); `db reset` → `test db` Files=146,
  Tests=7160 PASS (123, 141 ok); reset sonrası `obj_description` iki RPC adını içeriyor (reset öncesi eski metin: Sonnet'ler db
  reset koşmamış — doğru); proacl yalnız `postgres=X`; dist / test-results zaman damgaları koşudan önce (build / e2e koşulmadı).
- Fable kapısı: scope 5 (` M`), `??` yok · eol korundu (4 LF, kurulum.ts CRLF 1453/1453) · tsc 0 · lint 0 · hedefli vitest
  8 dosya / 189 test · atıf aracı 0/0/0 · `db reset` → `test db` Files=146, Tests=7160 PASS (123, 141 ok) · `obj_description` iki RPC adını içeriyor · e2e `ayarlar-yonlendirme` +
  `eposta-dogrulama` 4/4 yeşil (25,3 s; teardown 1 okul / 3 hesap) (mevcut 4173 build'i; kod satırı değişmedi). Commit `15d51d67`.
- Bulgular: Fable bulgusu 0; betik bulgusu 0; 1 düşük Sonnet bulgusu KAPSAM DIŞI (kart dosyayı yasaklıyordu): `apps/web/e2e/
  giris-google.spec.ts` dosya başı FİKSTÜR paragrafı ("`yeniOkulKur` signup verisindeki 'E2E Kurucu'") ve "Hukuki onay kapısı"
  testinin yorumu ("signup meta verisi") — G110'dan beri hesap yönetici API'siyle açılıyor, meta veri `user_metadata`. Yalnız
  yorum; ayrı küçük iş (kullanıcı kararı). `saglik-kayit.spec.ts`teki geçmiş zamanlı anlatım tarihsel, bulgu değil.
- Denetçinin bilgi notları: T12 Adım 1 metni doğru (teardown okulları `E2E_OKUL_ADI_ONEKI` önekiyle, hesapları desenle siler);
  §19 satırındaki "D kapanışta" ve rapor atfı kapanış commit'inde Fable doldurur; Sonnet-B raporunda iki kanıt özeti listelenen
  komutun üretmediği değerler taşıyordu (denetçi yeniden üretti: 147; `@@ -294,2 +294,5 @@`; 318); bir `python3` ölçüm komutu
  Windows mağaza kısayolunda askıda kaldı, denetçi durdurup `node` ile yineledi.
