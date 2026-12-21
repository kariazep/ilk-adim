# G108 — Google ile giriş ve üyelik — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT (CLAUDE.md Orkestrasyon): `fable-opus-sonnet`,
> beş koşu (A → B → C → D → E; biri kabul edilmeden sonraki başlamaz). Her koşu
> `Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})` ile ve
> `cd "e:/Proje/Kayıt"` sonrasında başlatılır. Sonnet `npm run build`, `db reset`, `test db`,
> docker ve e2e KOŞMAZ (tek istisna T17: yalnız kendi spec'i); yalnız `apps/web` içinde `npx tsc
> --noEmit` (Koşu A bulgusu: repo kökünde `npx tsc` sahte pakete gider) ve hedefli `npx vitest run
> <dosya>`. Depo dosyaları YALNIZ Edit aracıyla değiştirilir (önce
> Read; CRLF dosyada satır sonu korunur). Yoruma ve test başlığına satır numarası YAZILMAZ (G107).
> Adımlar `- [ ]` kutularıyla izlenir.

**Goal:** Okul kullanıcıları (kurucu, personel, veli) `/login`, `/register` ve `/invite/:token`
ekranlarından Google hesabıyla hesap açıp giriş yapabilsin; girişin ardından tek seferlik hukuki
onay kapısı ve (şifreli hesaba ilk Google bağlamada) zorunlu şifre yenileme kapısı çalışsın;
herkese açık iki hukuki sayfa ve Hesabım'da "Giriş yöntemi" bölümü olsun.

**Architecture:** Yönlendirmeli OAuth (`signInWithOAuth`, implicit akış, `prompt: select_account`)
→ `/auth/callback` dönüş sayfası (`next` güvenli yol) → `RequireAuth` → `MfaChallengeGate` → yeni
`GirisSonrasiKapi` (adım 1 şifre yenileme — oturum nesnesinden; adım 2 hukuki onay —
`user_legal_acceptances` sorgusu, destek oturumu ve bakım muaf) → okul ağacı. Onay yeni DEFINER RPC
`hukuki_onay_ver` ile (`kanal='oturum'`, aal2 kapısı, tavan 20). Düğme `VITE_GOOGLE_GIRIS=1`
bayrağına bağlı; CSP değişmez; Sentry hash temizliği.

**Tech Stack:** React 19 + react-router 8 + React Query 5 + @supabase/auth-js 2.110.9 + zod 4 + vitest
+ Playwright; Supabase (Postgres 15, PL/pgSQL, pgTAP); GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-10-13-g108-google-ile-giris-design.md` (Sürüm 3, onaylı:
`a0e60cee`). Bölüm numaraları (§) o belgeye aittir. Bu plan spec'ten argüman üretir; yürütücü ikisini
birlikte okur.

## 0. Onay kaydı

- Kullanıcı kararları (birebir): K-G108-1 "Tüm okul kullanıcıları (Recommended)" · K-G108-2 "Yalnız
  Google (Recommended)" · K-G108-3 "Güncel sürümü onaylamamış herkese (Recommended)" · K-G108-4
  "Herkese açık hukuki sayfalar ekle (Recommended)" · K-G108-5 "Onaylıyorum, spec'i yaz
  (Recommended)" · K-G108-6 "Evet, bu işte ekle (Recommended)" · K-G108-7 "Şimdi ek önlem iste" ·
  K-G108-8 "Onaylıyorum, planı yaz (Recommended)".
- Plan onayı (2026-10-14) — soru: "G108 uygulama planını (docs/superpowers/plans/2026-10-14-g108-
  google-ile-giris.md) onaylıyor musunuz? Onaylarsanız Koşu A'yı (veritabanı + yapılandırma + fikstürler
  + metin sürümü) fable-opus-sonnet ile hemen başlatırım; her koşu bitince sonucu, devirleri ve commit'i
  raporlarım." — yanıt birebir: "Onayla, Koşu A'yı başlat (Recommended)". Seçeneğin açıklaması: beş koşu
  sırayla (A → E); biri kabul edilmeden sonraki başlamaz; kod yazımı yalnız Sonnet'lerde, denetim
  Opus'ta; Fable build/lint/commit yapar; push yok. Plan commit'i `6ff0c912`.

## 1. Global Constraints

- Migration damgası `supabase/migrations/` dizinindeki en büyük damgadan (`20261006110000`) büyük:
  `20261013100000_g108_hukuki_onay_oturum.sql`. Dosya başında yalnız `--` satırlarıyla GERİ ALMA
  bloğu (spec §5.2 sırası). Yeni `admin_*` işlevi YOK (G91 sayımı 45 değişmez). Yeni işlev üçlü
  revoke + yalnız `authenticated` grant (G40). CLAUDE.md damga satırı yeni damgaya güncellenir.
- Yerel Supabase komutları pinli `npx -y supabase@2.116.0 …`; Deno `npx -y deno@2.9.6 check …`
  (EF değişmez, yine koşulur); e2e `npx playwright test --config=e2e/playwright.config.ts`. pgTAP
  her zaman TEMİZ veritabanında (`db reset` → `test db`).
- Görünür her metin `AUTH_METIN` / `LEGAL_METIN` / `SETTINGS_METIN` üzerinden; ham `<button>` /
  `<input>` YOK (yalnız `components/ui`); ham hex / rastgele px / `dark:` YOK (design-guard);
  `/src/routes/**` içinde ham `<h1>` yalnız `h1-parite-guard` istisnasıyla. Yeni rota ve kapı
  `lazy()`; `features/legal/metinler.ts`'i statik import eden TEK dosya
  `platform-metin-govdesi.tsx`.
- Yeni npm paketi YOK; `.env` dosyasına dokunulmaz; prod'a hiçbir şey uygulanmaz; push YOK; CSP
  (`apps/web/public/_headers`) DEĞİŞMEZ.
- Satır sonları §2'deki ölçümle aynı kalır (`git ls-files --eol`); yeni dosyalar LF; `git diff
  --check` temiz. Değiştirilen her dosyada yalnız karttaki değişiklik (`git diff --numstat`).
- Her sayısal grep ölçütü §2'de tabanda ölçüldü; ölçütün hedefi yorum/belge metninin kendisiyse
  "yorum satırları dahil ölçülür" diye kartta işaretlenir.
- Hiçbir mevcut test iddiası gevşetilmez; yalnız §2'de adı geçen testler planın söylediği biçimde
  güncellenir.
- Ortak sözlük (tüm koşular): `VITE_GOOGLE_GIRIS` (değer `'1'`), rota yolları `/auth/callback`,
  `/auth/sifre-yenile`, `/auth/hukuki-onay`, `/hukuki/aydinlatma`, `/hukuki/kosullar`; sessionStorage
  anahtarı `anaokulu.sosyal-giris-rol`; meta veri anahtarı `google_sifre_yenilendi`; RPC
  `hukuki_onay_ver(p_aydinlatma_surum text, p_kosullar_surum text)`; React Query anahtarı
  `['user', <userId>, 'hukuki-onay']`.

## 1b. Review Focus (spec'in söylemediği, kullanıcıyı ısıracak beş durum — testi sahibi göreve yazıldı)

1. **Giriş formunda Enter**: Google düğmesi eklendikten sonra e-posta/şifre alanında Enter şifreyle
   girişi gönderir, Google'a GİTMEZ (`type="button"` + form dışı yerleşim) — T8 (login.test) ve T8
   (register.test).
2. **`identities` zaman damgası eksik ya da eşit**: `sifreYenilemeGerekli` `false` döner (fail-open;
   bilgi yoksa kapı kilitlemez) — T11 (sifre-yenileme.test).
3. **Onay sayfasında çift tıklama**: "Devam et" `loading` iken ikinci tıklama RPC'yi ikinci kez
   ÇAĞIRMAZ — T13 (hukuki-onay.test).
4. **`next` sorgu ve hash taşır** (`/children?sekme=x#y`): dönüş sayfası hedefi olduğu gibi korur —
   T9 (callback.test).
5. **Hesabım'da şifre belirleme sonrası liste**: `USER_UPDATED` ile `session.user` yenilenince
   "Şifre belirle" düğmesi "Şifreyi değiştir" olur, "E-posta ve şifre" satırı görünür — T17
   (settings-profile.test).

## 2. Ölçümler (Fable, 2026-10-14, HEAD `a0e60cee`, vitest tabanı aynı gün)

- vitest tabanı: **486 dosya / 9 081 test** yeşil (114,8 sn). pgTAP: `supabase/tests/database` 143
  dosya + `supabase/tests/veli_portali.sql` → `test db` 144 dosya; en büyük numara 139 → yeni
  `140`. e2e spec 31 → Koşu E sonrası 32. Paket bütçesi 260 KB gzip, son ölçüm 245,66 KB.
- Satır sonları (`git ls-files --eol`, çalışma ağacı — korunur): **CRLF** → `.github/workflows/
  saas-deploy.yml`, `.github/workflows/saas-e2e.yml`, `apps/web/.env.example`,
  `apps/web/e2e/helpers/kurulum.ts`, `apps/web/src/features/auth/api.ts`,
  `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/settings/messages.ts`,
  `apps/web/src/lib/sentry.ts`, `apps/web/src/routes/auth/invite.tsx`, `login.tsx`,
  `register.tsx`, `verify-email.tsx`, `apps/web/src/routes/guards.tsx`, `mfa-gate.tsx`,
  `no-organization.tsx`, `router.tsx`, `apps/web/tests/appshell-lazy-guard.test.ts`,
  `apps/web/tests/h1-parite-guard.test.ts`, `apps/web/tests/lib/sentry.test.ts`,
  `apps/web/tests/routes/login.test.tsx`, `settings-profile.test.tsx`, `packages/shared/src/auth.ts`,
  `supabase/config.toml`, `supabase/seed.sql`. **LF** → `CLAUDE.md`, `teknik-mimari.md`,
  `legal/README.md`, `apps/web/src/features/legal/**` (messages, surumler, metinler, components/
  platform-metin-modal.tsx, hukuk-altbilgi.tsx), `apps/web/src/routes/settings/hesabim/profil.tsx`,
  `apps/web/tests/features/legal-altbilgi.test.tsx`, `apps/web/tests/legal-lazy-guard.test.ts`,
  `legal-sql-paritesi.test.ts`, `tests/routes/admin-login.test.tsx`, `auth-h1-sozlesmesi.test.tsx`,
  `invite.test.tsx`, `no-organization.test.tsx`, `register.test.tsx`, `verify-email.test.tsx`,
  `supabase/tests/database/139_g105_abonelik_suresi.sql`.
- Tabanlar: `grep -c signInWithOAuth apps/web/src/features/auth/api.ts` → 0 · `grep -rl
  google_sifre_yenilendi apps/web/src | wc -l` → 0 · `grep -c hukuki_onay_ver
  supabase/tests/database/139_g105_abonelik_suresi.sql` → 0 · `139`'da "37" üç satırda (baş yorum
  "37 ad", (c) maddesi "37 ad", `37::bigint` + I2 açıklama dizesi "37 adin" aynı satır) ·
  `teknik-mimari.md`'de "37 ad" 2 satır (§6.3) · `grep -rc VITE_GOOGLE_GIRIS apps/web/.env.example
  .github/workflows/saas-deploy.yml .github/workflows/saas-e2e.yml` → 0/0/0 · `grep -c '^  it('
  apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` → 16 · `grep -c legal_kanal supabase/seed.sql`
  → 0 · `grep -c legal_kanal apps/web/e2e/helpers/kurulum.ts` → 0 · `tests/lib/sentry.test.ts`'te
  `#` iddiası 0 · CLAUDE.md damga satırı "bugün: `20261006110000`'den sonra" (1 satır) ·
  `legal-lazy-guard.test.ts` beş dosya listesi ve K3 ('platform-metin-modal.tsx: "from
  \'../metinler\'" VAR').
- Kalıplar (Sonnet'ler okur): `routes/mfa-gate.tsx` (kapı iskeleti, `FullPageLoading`,
  `tamYol`); `routes/auth/dogrulama.tsx` (`guvenliFrom`, `resetQueries(['user'])`, `from`
  dönüşü); `routes/guards.tsx` `RequireOrg` hata dalı (`UyelikGuardHatasi`: `EmptyState
  titleAs="h1"` + "Tekrar dene"), `RequireActiveSubscription` destek muafiyeti
  (`organization?.destekOturumu`); `features/platform-duyuru/api.ts` (`platformDuyuruKeys.aktif`,
  `tur: 'bakim'`); `features/auth/giris-rolleri.ts` (sessionStorage try/catch kalıbı,
  `isaretleGirisRolKontrolu`); `features/legal/components/hukuk-onay-kutulari.tsx`; `routes/on-kayit/
  index.tsx` (herkese açık sayfa üst bloğu: `Logo` + `URUN_ADI` + `PublicTemaDugmesi`, `main
  max-w-2xl`); `tests/routes/router-admin-login-guard.test.ts` (router kaynak bekçisi kalıbı);
  `tests/routes/dogrulama.test.tsx` (session + queryClient mock kalıbı); `supabase/migrations/
  20260909150000_g57_set_own_consent_aal2.sql` ("1b. MFA aal2 kapısı" bloğu); `supabase/tests/
  database/90_g38_destek_oturumu.sql` (destek oturumu fikstürü, D5 `salt_okuma` kalıbı),
  `65_mfa_sema.sql` / `66_mfa_aal_politika.sql` (doğrulanmış TOTP faktörü fikstürü, aal claim),
  `111_g61_hukuki_onay.sql` (meta veri → satır fikstürü), `134_g92_g91_devirleri.sql` A1
  (`proconfig` iddiası).
- auth-js 2.110.9 davranışı (spec §2.3, doğrulandı): `signInWithOAuth` tarayıcıda yalnız URL kurar
  (`queryParams` eklenir, `redirect_to` `encodeURIComponent`) ve `window.location.assign`; hata
  durumunda hash TEMİZLENMEZ; `getSession()` `initialize`'ı bekler → `anonymous` kesin sonuç;
  `signOut({ scope: 'others' })` mevcut; `User.identities?: UserIdentity[]` (`id`, `identity_id`,
  `provider`, `created_at?`); `updateUser({ password, data })` tek çağrı.
- `destek_yazma_bekci` (G60b tanımı): `user_legal_acceptances` kara listede DEĞİL → salt-okuma
  oturumunda `salt_okuma`, yazma onaylı oturumda geçer; bakım duyurusunda `bakim_modu`.
- `register.tsx` tek `<form>` (h1 ve açıklama formun İÇİNDE); `login.tsx` rol kartları `<form>`un
  dışında, form `onSubmit` ile; `invite.tsx` `existingAccount` dalı `registerInvitee`
  `kullanici_zaten_var` ile açılır, `cikisVeGiris` `navigate('/login', { replace: true })` state'siz.
- `hukuk-altbilgi.tsx`: iki `Button type="button"` (modal) + `mailto` `<a>`; `legal-altbilgi.test.tsx`
  5 `it` (iki düğme + mailto; dialog mount edilmez; iki açılış; ayırıcı sarmalayıcı).
- `platform-metin-modal.tsx`: `DialogDescription` `M.surum(...)`; işletmeci `div` + gövde `<p>`
  "mt-4 flex flex-col gap-4" sarmalayıcıda; `legal-modal.test.tsx` D-1 testi DOM şeklini kilitler.
- `profil.tsx`: `BuSayfada` bölüm listesi (`ayar-kisisel-bilgiler`, `ayar-guvenlik`,
  `ayar-oturumlar`, `ayar-sistemdeki-verilerim`, koşullu `ayar-verilerim`); "Kişisel bilgiler" `Card`
  → `ayar-guvenlik` `div`.
- `seed.sql`: üç demo hesap tek `insert into auth.users … values` bloğunda
  (`raw_user_meta_data` `'{"full_name":"Demo Müdür"}'::jsonb` vb.), dördüncü `muhasebe-a@test.local`
  ayrı blokta; `kurulum.ts` `yeniOkulKur` `data: { full_name: 'E2E Kurucu' }`.
- `legal-sql-paritesi.test.ts`: `import.meta.glob('../../../supabase/migrations/*.sql')`,
  `g61MigrationBul()`, `SURUM_LITERAL_DESENI`, `ORNEKLER` dizisi; `HUKUKI_METIN_SURUMLERI` desen
  testi.
- `lib/sentry.ts`: `beforeBreadcrumb` yalnız `deger.includes('?')` → `slice(0, indexOf('?'))`;
  `beforeSend` yalnız `message` + `exception.values`; `sentry.test.ts` 11 `it`.
- `saas-deploy.yml` build env bloğu (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SENTRY_DSN`,
  `VITE_TURNSTILE_SITE_KEY`, `VITE_DEPLOY_SHA`); `saas-e2e.yml` "apps/web/.env üret" adımı iki
  `echo` satırı.
- `teknik-mimari.md` çapaları: §5.3 "### 5.3 Kullanıcı nasıl sisteme girer"; §5.4 başlığı; §6.3 "37
  ad" iki satır; §7.2u "### 7.2u G61 — …"; §8.3 tablo satırı "| Google/Apple ile giriş | MVP'de
  kapalı | |"; §8.8 "### 8.8 Observability minimumu"; §11.1 tablo (son satır 38 Destek oturumu);
  §16 "## 16. KVKK ve Çocuk Verisi"; §19 son satır (Fable yazar, kapanışta). `legal/README.md`
  "G97 değişikliği" paragrafından sonra G108 paragrafı.

## 3. Koşu A — veritabanı, yapılandırma, fikstürler, metin sürümü

### T1 — Migration `supabase/migrations/20261013100000_g108_hukuki_onay_oturum.sql` (Sonnet-A)

**Files:** Create: `supabase/migrations/20261013100000_g108_hukuki_onay_oturum.sql` (LF).

**Interfaces (produces):** `public.hukuki_onay_ver(p_aydinlatma_surum text, p_kosullar_surum text)
returns void` (DEFINER, VOLATILE, `search_path=public`; EXECUTE yalnız `authenticated`; hatalar
`yetkisiz` · `gecersiz_surum` · `limit_asildi` + tetikleyiciden `salt_okuma` / `bakim_modu`) ·
`user_legal_acceptances.kanal` CHECK `('register','invite','oturum')` · `handle_new_user` `name`
yedeği.

- [ ] **Adım 1 — başlık + geri alma** (yalnız `--`): G108, spec §5.2; GERİ ALMA sırası (1) `drop
  function if exists public.hukuki_onay_ver(text, text);` (2) `delete from
  public.user_legal_acceptances where kanal = 'oturum';` (veri kaybı notu) (3) `handle_new_user`
  G61 gövdesi (`coalesce(new.raw_user_meta_data->>'full_name', '')`) + üçlü revoke (4) `alter table
  … drop constraint user_legal_acceptances_kanal_check, add constraint
  user_legal_acceptances_kanal_check check (kanal in ('register','invite'))`.
- [ ] **Adım 2 — CHECK:** `alter table public.user_legal_acceptances drop constraint
  user_legal_acceptances_kanal_check, add constraint user_legal_acceptances_kanal_check check (kanal
  in ('register','invite','oturum'));` (satır içi isimsiz CHECK'in otomatik adı; emsal
  `20260822130000_g26_erisim_log_saklama.sql` `retention_policies_data_category_check`).
- [ ] **Adım 3 — işlev** (spec §5.2 gövdesi BİREBİR):

```sql
create function public.hukuki_onay_ver(p_aydinlatma_surum text, p_kosullar_surum text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'yetkisiz'; end if;
  -- G57 C2 emsali (K5 asimetrisi): mfa_aal2_kapisi bu DEFINER islevi kapsamaz;
  -- faktorlu hesap aal1'de yazamaz, faktorsuz hesap muaftir.
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;
  if p_aydinlatma_surum is null or p_kosullar_surum is null then raise exception 'gecersiz_surum'; end if;
  if (select count(*) from public.user_legal_acceptances where user_id = v_uid) >= 20 then
    raise exception 'limit_asildi';
  end if;
  begin
    insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
    values (v_uid, 'platform_aydinlatma', p_aydinlatma_surum, 'oturum'),
           (v_uid, 'kullanim_kosullari', p_kosullar_surum, 'oturum')
    on conflict on constraint user_legal_acceptances_tekil do nothing;
  exception when check_violation then
    raise exception 'gecersiz_surum';
  end;
end; $$;
comment on function public.hukuki_onay_ver(text, text) is 'G108 — giris sonrasi hukuki onay kapisi: hesap sahibi guncel platform metin surumlerini onaylar (kanal=oturum). Hesap duzeyi; organizasyon ve abonelikten bagimsiz (139 I grubu istisnasi). Surum istemci beyanidir; bicim tablo CHECK i, tavan 20 satir.';
revoke all on function public.hukuki_onay_ver(text, text) from public, anon, authenticated;
grant execute on function public.hukuki_onay_ver(text, text) to authenticated;
```

- [ ] **Adım 4 — `handle_new_user`:** `20260916100000_g61_hukuki_onay.sql`'deki gövde `create or
  replace` ile AYNEN, tek fark profil satırı: `values (new.id, coalesce(new.raw_user_meta_data->>'full_name',
  new.raw_user_meta_data->>'name', ''))`; ardından `revoke all on function public.handle_new_user()
  from public, anon, authenticated;` (G40 — create or replace ACL'yi korur, kural gereği yine yazılır).
- [ ] **Adım 5 — kanıt:** `grep -c "^/\*" <dosya>` → 0; `grep -c "not in (select" <dosya>` → 0; `grep
  -c "revoke all on function" <dosya>` → 2; `grep -c "grant execute" <dosya>` → 1; `tr -cd '\r' <
  <dosya> | wc -c` → 0. Veritabanı KOŞULMAZ (Opus kapısı).

### T2 — `CLAUDE.md` damga (Sonnet-A)

**Files:** Modify: `CLAUDE.md` (damga satırı "bugün: `20261006110000`'den sonra").

- [ ] "bugün: `20261006110000`'den sonra" → "bugün: `20261013100000`'den sonra" (yorum satırları
  dahil ölçülür).
- [ ] Kanıt: `grep -c "20261013100000" CLAUDE.md` → 1 (taban 0); `git diff --numstat -- CLAUDE.md`
  → 1/1.

### T3 — pgTAP `supabase/tests/database/140_g108_hukuki_onay_oturum.sql` + `139` (Sonnet-A)

**Files:** Create: `supabase/tests/database/140_g108_hukuki_onay_oturum.sql` (LF; iskelet
`111_g61_hukuki_onay.sql`: `begin; create extension if not exists pgtap with schema extensions;
select plan(N); … select * from finish(); rollback;`). Modify: `139_g105_abonelik_suresi.sql`
(LF).

**Consumes:** T1.

- [ ] **Fikstür (140):** dört hesap `auth.users` + `auth.identities` (111 kalıbı; `raw_user_meta_data`
  yalnız `full_name`): F1 faktörsüz; F2 doğrulanmış TOTP faktörü (`65`/`66` kalıbı: `auth.mfa_factors`
  `status='verified'`); F3 faktörsüz, `register` kanallı mevcut iki satır (sürüm `v0.3-2026-10` iki
  tür için — 111 kalıbı: meta veriyle açılan hesap, `handle_new_user` yazar); F4 faktörsüz, tavan
  testi için 18 satır önceden (postgres olarak doğrudan insert, 9 farklı sürüm × 2 tür); P bayraklı
  platform yetkilisi (90 kalıbı) + bir okul + açık destek oturumu (`write_decision` beklemede:
  salt-okuma). Kimlik: `set local role authenticated` + `request.jwt.claims` (`sub`, `role`,
  `aal`); postgres'e dönüşte `reset role` + claims boş (139 notu).
- [ ] **Yapı (≈ 9):** `has_function('public','hukuki_onay_ver', array['text','text'])`; `prosecdef`
  true; `provolatile = 'v'`; `proconfig = {search_path=public}` (134 A1 kalıbı); `has_function_privilege
  ('anon', …, 'EXECUTE')` false; `has_function_privilege('authenticated', …)` true; PUBLIC EXECUTE
  yok (`aclexplode` 95 #14 kalıbı); CHECK: postgres `insert … kanal='oturum'` `lives_ok`, `kanal='x'`
  `throws_ok(…, '23514')`; `handle_new_user` gövdesi `name` yedeğini taşır (`prosrc like
  '%->>''name''%'` — `full_name` eşleşmez).
- [ ] **Davranış (≈ 14):** F1 aal1 `select hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')` `lives_ok`
  → 2 satır, `kanal='oturum'`, `accepted_at` `now()` ile aynı işlem içinde (`= now()`); aynı çağrı
  ikinci kez `lives_ok` ve satır sayısı yine 2; F1 `('1.0', 'v0.3-2026-10')` → `throws_ok(…,'P0001',
  'gecersiz_surum')`; `(null, 'v0.3-2026-10')` → `gecersiz_surum`; kimliksiz (`reset role`, claims
  boş) → `yetkisiz`; F2 aal1 → `yetkisiz`; F2 aal2 → `lives_ok` + 2 satır; F3 aynı sürümler →
  `lives_ok`, satır sayısı 2 kalır (çakışma yok); F3 `('v0.4-2026-11','v0.4-2026-11')` → 4 satır
  (tarihçe); F1'in çağrısı F3'ün satırlarını DEĞİŞTİRMEZ (uid oturumdan: F3 sayısı sabit); F4
  → `limit_asildi` (18 + 2 = 20 sınırı: 18 satırda çağrı `limit_asildi` DEĞİL → 20 olur; ikinci
  farklı sürümle çağrı `limit_asildi`); P salt-okuma destek oturumunda (aal2 claim) → `throws_ok(…,
  'P0001', 'salt_okuma')` (90 D5 kalıbı); `handle_new_user` `name` yedeği: `raw_user_meta_data =
  '{"name":"Yalniz Name"}'` ile `auth.users` insert → `profiles.full_name = 'Yalniz Name'`;
  `'{}'` ile → `''`.
- [ ] **`139`:** `pg_temp.g105_islev_istisna()` listesine `'hukuki_onay_ver'` — yeni satır: `--
  (4) Hesap düzeyi (1): hukuki onay — üyelik ve abonelikten bağımsız (G108).` + `'hukuki_onay_ver'`
  (3 numaralı grubun SONUNA, `'mark_thread_read'` sonrasına virgülle); "37" → "38" dört yerde: baş
  yorum "(37 ad;" → "(38 ad;", (c) maddesi "(37 ad," → "(38 ad,", `37::bigint` → `38::bigint`, I2
  açıklama dizesi "37 adin" → "38 adin" (yorum satırları dahil ölçülür). `plan(171)` DEĞİŞMEZ.
- [ ] `plan(N)` = iddia sayısı; kanıt `grep -c "^select \(ok\|is\|isnt\|throws_ok\|lives_ok\|has_function\|
  function_privs_are\|is_empty\|isa_ok\|cmp_ok\|matches\|results_eq\)" 140…` = N; `grep -c
  hukuki_onay_ver 139…` → 1 (taban 0); `grep -c "37 ad\|37::bigint\|37 adin" 139…` → 0 (taban 3);
  `grep -c "38 ad\|38::bigint\|38 adin" 139…` → 3; `tr -cd '\r' < 140… | wc -c` → 0.

### T4 — Yapılandırma ve iş akışları (Sonnet-B)

**Files:** Modify: `supabase/config.toml` (CRLF), `apps/web/.env.example` (CRLF),
`.github/workflows/saas-deploy.yml` (CRLF), `.github/workflows/saas-e2e.yml` (CRLF).

- [ ] `config.toml`: `[auth] additional_redirect_urls = ["https://127.0.0.1:3000",
  "http://localhost:5173/**", "http://localhost:4173/**"]`; `[auth.external.apple]` bloğunun
  altına spec §5.3 `[auth.external.google]` bloğu (yorum + yedi anahtar; `enabled = false`,
  `client_id = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)"`, `secret =
  "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)"`, `redirect_uri = ""`, `url = ""`, `skip_nonce_check =
  false`, `email_optional = false`).
- [ ] `.env.example`: Turnstile bloğunun altına yorumlu `# VITE_GOOGLE_GIRIS=1` + açıklama ("Google ile
  devam et" düğmesini gösterir; sağlayıcı Supabase panelinde açılmadan AÇILMAZ; yerelde tam akış
  için config.toml `[auth.external.google]` notu).
- [ ] `saas-deploy.yml`: build env bloğuna `VITE_TURNSTILE_SITE_KEY` satırından sonra
  `VITE_GOOGLE_GIRIS: ${{ vars.VITE_GOOGLE_GIRIS }}` (+ yorum: 🔒 panel adımından sonra `1`; boşsa düğme
  görünmez). `saas-e2e.yml`: `.env üret` adımındaki `{ … } > apps/web/.env` bloğuna üçüncü satır
  `echo "VITE_GOOGLE_GIRIS=1"` (e2e düğme varlığını ölçer, tıklamaz).
- [ ] Kanıt: `grep -c "auth.external.google" supabase/config.toml` → 1 (taban 0); `grep -c
  "localhost:5173" supabase/config.toml` → 1; `grep -c VITE_GOOGLE_GIRIS apps/web/.env.example
  .github/workflows/saas-deploy.yml .github/workflows/saas-e2e.yml` → 1/1/1 (taban 0/0/0; yorum
  satırları dahil ölçülür); dört dosyada CR sayısı = satır sayısı (CRLF korundu).

### T5 — Metin sürümü, fikstür meta verisi, parite bekçisi, paylaşılan şema (Sonnet-B)

**Files:** Modify: `apps/web/src/features/legal/surumler.ts` (LF), `metinler.ts` (LF),
`legal/README.md` (LF), `supabase/seed.sql` (CRLF), `apps/web/e2e/helpers/kurulum.ts` (CRLF),
`apps/web/tests/legal-sql-paritesi.test.ts` (LF), `packages/shared/src/auth.ts` (CRLF).

**Interfaces (produces):** `HUKUKI_METIN_SURUMLERI.platform_aydinlatma = 'v0.3-2026-10'` ·
`@shared/auth` `legalAcceptSchema` + `LegalAcceptInput` (`{ aydinlatmaOkundu: boolean;
kosullarKabul: boolean }`).

- [ ] `surumler.ts`: `platform_aydinlatma: 'v0.3-2026-10'` (`kullanim_kosullari` değişmez).
- [ ] `metinler.ts`: `platform_aydinlatma` şablonunda "İŞLENEN VERİLER" bölümünün SONUNA (bir sonraki
  "İŞLEME AMACI VE HUKUKİ SEBEP" başlığından önce, aynı boş satır düzeniyle) spec §5.4 "GOOGLE İLE
  GİRİŞ" bölümü BİREBİR. Metne okul adı / e-posta / unvan GÖMÜLMEZ; `@` karakteri yok.
- [ ] `legal/README.md`: "G97 değişikliği" paragrafından sonra "**G108 değişikliği (2026-10-14) —
  hukukçunun bakması gereken yeni içerik:**" paragrafı: Google ile giriş bölümü (ad, e-posta, hesap
  tanımlayıcısı, fotoğraf bağlantısı, tarayıcıda geçici erişim anahtarı; Google ayrı veri sorumlusu;
  yurt dışına aktarım), platform aydınlatma sürümü `v0.3-2026-10`; giriş sonrası onay kapısı
  mevcut hesap sahiplerinden güncel sürümü bir kez yeniden alır. Tablodaki platform satırının sürüm
  hücresi (varsa) `v0.3-2026-10`.
- [ ] `seed.sql`: dört demo hesabın `raw_user_meta_data` JSON'una `legal_kanal`, `legal_aydinlatma_surum`,
  `legal_kosullar_surum` (ikisi de `v0.3-2026-10`) — ör. `'{"full_name":"Demo Müdür","legal_kanal":
  "register","legal_aydinlatma_surum":"v0.3-2026-10","legal_kosullar_surum":"v0.3-2026-10"}'::jsonb`;
  `muhasebe-a@test.local` bloğunda da aynı. Başka hiçbir satır değişmez.
- [ ] `kurulum.ts`: dosya başındaki import bloğuna `import { HUKUKI_METIN_SURUMLERI } from
  '../../src/features/legal/surumler';` (yaprak modül, zod'suz — `e2e-import-zinciri-bekcisi`
  uyumlu); `yeniOkulKur` `data: { full_name: 'E2E Kurucu', legal_kanal: 'register',
  legal_aydinlatma_surum: HUKUKI_METIN_SURUMLERI.platform_aydinlatma, legal_kosullar_surum:
  HUKUKI_METIN_SURUMLERI.kullanim_kosullari }` (dosya başı yorumuna bir cümle: G108 onay kapısı
  nedeniyle meta veri).
- [ ] `legal-sql-paritesi.test.ts`: yeni `describe('G108 — seed ve e2e fikstür sürüm paritesi')`
  iki `it`: (1) `../../../supabase/seed.sql` (`import.meta.glob` `?raw` eager, tek dosya) içindeki
  her `"legal_aydinlatma_surum":"…"` literali `HUKUKI_METIN_SURUMLERI.platform_aydinlatma`'ya, her
  `"legal_kosullar_surum":"…"` literali `.kullanim_kosullari`'na eşit ve her anahtar en az 4 kez
  geçiyor; (2) `../e2e/helpers/kurulum.ts` kaynağı `HUKUKI_METIN_SURUMLERI.platform_aydinlatma` ve
  `.kullanim_kosullari` ifadelerini ve `legal_kanal: 'register'` dizgisini içeriyor (kaynak metin
  taraması, modül çalıştırılmaz).
- [ ] `packages/shared/src/auth.ts`: `inviteAcceptSchema`'dan sonra `export const legalAcceptSchema =
  z.object({ aydinlatmaOkundu: onayZorunlu, kosullarKabul: onayZorunlu });` ve tiplerde `export type
  LegalAcceptInput = z.infer<typeof legalAcceptSchema>;`.
- [ ] Kanıt: `npx tsc --noEmit -p apps/web` 0; `npx vitest run tests/legal-sql-paritesi.test.ts
  tests/features/legal-modal.test.tsx tests/e2e-import-zinciri-bekcisi.test.ts` yeşil; `grep -c
  legal_kanal supabase/seed.sql` → 4 (taban 0); `grep -c legal_kanal apps/web/e2e/helpers/kurulum.ts`
  → 1 (taban 0); `grep -c "GOOGLE İLE GİRİŞ" apps/web/src/features/legal/metinler.ts` → 1; `grep -c
  "v0.3-2026-10" apps/web/src/features/legal/surumler.ts` → 2; CRLF dosyalarda CR = satır sayısı.

### Koşu A kabul ölçütleri

1. Opus kapısı: `npx -y supabase@2.116.0 db reset` çıkış 0 (yeni migration uygulandı; seed dört
   hesap için `user_legal_acceptances` 8 satır yazdı: psql `select count(*) from
   user_legal_acceptances where kanal='register' and user_id in (seed id'leri)` → 8) → `npx -y
   supabase@2.116.0 test db` **145 dosya**, tümü yeşil (`140` N iddia, `139` 171 aynen).
2. psql: `select proname from pg_proc where proname='hukuki_onay_ver'` 1 satır; `pg_get_constraintdef`
   `user_legal_acceptances_kanal_check` `'oturum'` içerir; `133` sayımı 45 aynen; `95` yeşil.
3. `apps/web`: `npx tsc --noEmit` 0; tam vitest yeşil (486 dosya / 9 081 + yeni parite `it`leri);
   `npx vitest run tests/legal-sql-paritesi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts
   tests/legal-modal* tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts` yeşil.
4. Sayısal ölçütler: T2 / T3 / T4 / T5 kanıt satırları; `git status --porcelain --untracked-files=all`
   yalnız Koşu A kapsamındaki 12 dosya; satır sonları §2; `git diff --check` temiz.
5. e2e KOŞULMAZ (istemci davranışı değişmedi; fikstür değişikliği Koşu E'de tüm spec'lerle ölçülür).

### Koşu A sonuç kaydı (2026-10-14)

- Koşu `wf_918dc111-7ef` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,48 M token, 360
  araç çağrısı, ≈ 57 dk.
- Opus kapısı: `db reset` 0 (seed 8 `register` satırı), `test db` **145 dosya / 7 099 test** (140:
  35 iddia — Y10 · D22 · H3; 139 plan(171) aynen; 133 sayımı 45), psql (işlev 1, CHECK `oturum`,
  PUBLIC 0 / anon false / authenticated true; `service_role` G40 varsayılanıyla EXECUTE taşır —
  ölçüt metni "yalnız postgres + authenticated" yanlıştı, özü karşılandı), tsc 0, vitest 486 / 9 083,
  lint 0, `supabase stop` + `start` ile GoTrue yeni bloğu yükledi (google=false, 5173/4173 izin
  listesinde). Fable kapısı: build + lint + tsc (aşağıdaki commit).
- Fable bulguları (5, hepsi düşük, depo değişikliği istemedi): (1) `npx tsc --noEmit -p apps/web` repo
  kökünde çalışmaz → bu belgede ve sonraki kartlarda "apps/web içinde `npx tsc --noEmit`"; (2) ACL
  ölçütü metni (service_role) düzeltildi; (3) kart adımındaki "admin_" metni ölçütle çelişti — Sonnet
  "admin önekli" yazdı, ders hafızada; (4) `teknik-mimari.md` §16 "v0.2-2026-09" anışı T18 kapsamına
  eklendi; (5) `legal/README.md` "Gösterim" hücresi Koşu D'de bayatlayacak → README Koşu D Sonnet-A
  kapsamına alındı, Koşu E yasağından çıkarıldı.
- Bölme notları: plan md.4 "12 dosya" → 15; `localhost:5173` ham sayım 2 (yorum dahil); `revoke all`
  ham 3; 140 iddia sayısı 35; vitest beklentisi 9 083; `legal-sql-paritesi` yalnız G61 migration'ını
  tarar — G108 `handle_new_user` gövdesindeki iki sürüm deseni literali bekçisiz (ayrı iş önerisi).

### Koşu A kapsamı

Sonnet-A: `supabase/migrations/20261013100000_g108_hukuki_onay_oturum.sql` (yeni),
`supabase/tests/database/140_g108_hukuki_onay_oturum.sql` (yeni),
`supabase/tests/database/139_g105_abonelik_suresi.sql`, `CLAUDE.md`.
Sonnet-B: `supabase/config.toml`, `apps/web/.env.example`, `.github/workflows/saas-deploy.yml`,
`.github/workflows/saas-e2e.yml`, `apps/web/src/features/legal/surumler.ts`,
`apps/web/src/features/legal/metinler.ts`, `legal/README.md`, `supabase/seed.sql`,
`apps/web/e2e/helpers/kurulum.ts`, `apps/web/tests/legal-sql-paritesi.test.ts`,
`packages/shared/src/auth.ts`.

### Koşu A yasakları

Eski migration dosyaları; `handle_new_user` dışında mevcut işlevler; `apps/web/src` (Koşu B–D:
`surumler.ts` / `metinler.ts` hariç); `teknik-mimari.md` (Koşu E); adı geçmeyen pgTAP dosyaları;
`.env`; Edge Function'lar; `apps/web/public/_headers`.

## 4. Koşu B — Google düğmesi, dönüş sayfası, Sentry

### T6 — `features/auth/api.ts` + `messages.ts` + bekleyen rol işareti (Sonnet-A)

**Files:** Modify: `apps/web/src/features/auth/api.ts` (CRLF), `apps/web/src/features/auth/messages.ts`
(CRLF). Create: `apps/web/src/features/auth/sosyal-giris-isareti.ts` (LF).

**Interfaces (produces):**
- `signInWithGoogle(next?: string): Promise<void>` — `supabase.auth.signInWithOAuth({ provider:
  'google', options: { redirectTo, queryParams: { prompt: 'select_account' } } })`; `redirectTo =
  `${window.location.origin}/auth/callback`` + `next` varsa `?next=${encodeURIComponent(next)}`;
  `error` varsa fırlatılır.
- `yeniSifreBelirle(password: string, googleKimlikId: string): Promise<void>` — `supabase.auth.updateUser
  ({ password, data: { google_sifre_yenilendi: googleKimlikId } })`; `error` fırlatılır (Koşu C kullanır).
- `digerOturumlariKapat(): Promise<void>` — `supabase.auth.signOut({ scope: 'others' })`; `error`
  fırlatılır (Koşu C kullanır).
- `sosyal-giris-isareti.ts`: `BEKLEYEN_ROL_ANAHTARI = 'anaokulu.sosyal-giris-rol'`;
  `yazBekleyenRol(rol: GirisRolKartiId): void`; `tuketBekleyenRol(): GirisRolKartiId | null`
  (okur ve siler); `silBekleyenRol(): void` — hepsi sessionStorage, try/catch (giris-rolleri.ts
  kalıbı; geçersiz değer `null`).
- `AUTH_METIN.sosyal = { googleIleDevam: 'Google ile devam et', veyaGiris: 'veya e-postanızla giriş
  yapın', veyaKayit: 'veya e-postayla hesap açın', veyaDavet: 'veya e-postayla hesap oluşturun',
  veyaSifre: 'veya şifrenizle giriş yapın' }`; `AUTH_METIN.callback = { baslik: 'Google ile giriş',
  tamamlaniyor: 'Girişiniz tamamlanıyor…', hataBaslik: 'Giriş tamamlanamadı', iptal: 'Google girişini
  iptal ettiniz ya da izin vermediniz. Yeniden deneyebilir ya da e-postanızla giriş yapabilirsiniz.',
  epostaDogrulanmamis: 'Google hesabınızın e-posta adresi doğrulanmamış. Google hesabınızda doğrulanmış
  bir e-posta adresi olmalı.', genel: 'Google ile giriş tamamlanamadı. Lütfen tekrar deneyin ya da
  e-postanızla giriş yapın.', girisDon: 'Girişe dön', daveteDon: 'Davete dön' }`;
  `AUTH_METIN.invite.googleFarkliHesap = 'Google ile girdiyseniz çıkış yapıp başka bir Google hesabı
  seçin.'`.

- [ ] Test önce: `apps/web/tests/features/auth-api-google.test.ts` (yeni; `tests/features/auth-api-
  platform.test.ts` kalıbı: `vi.mock('../../src/lib/supabase')`): `signInWithGoogle()` →
  `signInWithOAuth` tek çağrı, `provider: 'google'`, `options.redirectTo === `${location.origin}/auth/
  callback``, `options.queryParams.prompt === 'select_account'`; `signInWithGoogle('/invite/abc')` →
  `redirectTo` `…/auth/callback?next=%2Finvite%2Fabc`; `error` dönerse fırlatır;
  `yeniSifreBelirle('Yeni12345678', 'kimlik-1')` → `updateUser({ password: 'Yeni12345678', data: {
  google_sifre_yenilendi: 'kimlik-1' } })`; `digerOturumlariKapat()` → `signOut({ scope: 'others' })`.
  Ayrıca `tests/features/sosyal-giris-isareti.test.ts` (yeni): yaz → tüket döndürür ve siler; geçersiz
  değer `null`; `sessionStorage` erişimi fırlatırsa `null`/sessiz.
- [ ] `npx vitest run tests/features/auth-api-google.test.ts tests/features/sosyal-giris-isareti.test.ts`
  → KIRMIZI (dışa aktarım yok).
- [ ] Uygulama (api.ts'e üç fonksiyon + başlık yorumu; messages.ts'e üç grup; yeni işaret modülü).
- [ ] Aynı komut → YEŞİL; `npx vitest run tests/routes/login.test.tsx tests/features/auth-api-platform.test.ts`
  yeşil (automock yeni fonksiyonları kapsar).
- [ ] Kanıt: `grep -c signInWithOAuth apps/web/src/features/auth/api.ts` → 1 (taban 0); `grep -c
  "select_account" …/api.ts` → 1; CRLF korundu.

### T7 — Düğme bileşeni + logo (Sonnet-A)

**Files:** Create: `apps/web/src/features/auth/components/sosyal-giris.tsx` (LF),
`apps/web/public/google-g.svg`, `apps/web/tests/features/sosyal-giris.test.tsx` (LF).

**Interfaces (produces):** `googleGirisAcikMi(): boolean` (`import.meta.env.VITE_GOOGLE_GIRIS ===
'1'`, render anında okunur — Turnstile kalıbı, `vi.stubEnv` ile sınanır) ·
`GoogleIleDevamDugmesi(props: { next?: string; secilenRol?: GirisRolKartiId | null; ayiriciMetni:
string; className?: string }): ReactElement | null` — bayrak kapalıysa `null`; açıksa: `<div
className="flex flex-col gap-4 …">` içinde `Button variant="secondary" type="button" className="w-full"
loading={yukleniyor}` + `<img src="/google-g.svg" alt="" aria-hidden width={18} height={18}>` +
`AUTH_METIN.sosyal.googleIleDevam`; altında `VeyaAyirici` (`<div className="flex items-center gap-3">
<Separator className="flex-1" /><span className="text-caption text-natural-text-muted">{metin}</span>
<Separator className="flex-1" /></div>`); tıklama: `secilenRol` varsa `yazBekleyenRol`, `setYukleniyor
(true)`, `await signInWithGoogle(next)`; istisna → `FormHata` + `setYukleniyor(false)` + işareti sil;
`useEffect` `window.addEventListener('pageshow', (e) => { if (e.persisted) setYukleniyor(false) })`.

- [ ] `google-g.svg`: resmi dört renkli Google "G" işareti (`viewBox="0 0 48 48"`, dört `<path>`:
  mavi `#4285F4` sağ üst, yeşil `#34A853` alt, sarı `#FBBC05` sol, kırmızı `#EA4335` üst —
  Google Identity markalama dosyasının vektörü; `src/` dışında, design-guard taramaz).
- [ ] Test önce (`sosyal-giris.test.tsx`; `vi.mock('../../src/features/auth/api')`): bayrak yokken
  `container` boş; `vi.stubEnv('VITE_GOOGLE_GIRIS', '1')` ile düğme `getByRole('button', { name:
  'Google ile devam et' })` ve `type="button"`; ayırıcı metni `getByText` ile görünür, `getByLabelText
  (/e-posta/i)` eşleşme YOK (etiket değil); tıklama → `signInWithGoogle('/x')` + `secilenRol='veli'`
  verilmişse sessionStorage `anaokulu.sosyal-giris-rol` = `'veli'`; `signInWithGoogle` reddederse
  `role="alert"` görünür ve işaret silinir; `pageshow` `persisted:true` → düğme yeniden etkin.
- [ ] Kırmızı → uygulama → yeşil. `npx tsc --noEmit -p apps/web` 0.

### T8 — Üç ekrana düğme: `login.tsx`, `register.tsx`, `invite.tsx` + testler (Sonnet-A)

**Files:** Modify: `apps/web/src/routes/auth/login.tsx` (CRLF), `register.tsx` (CRLF), `invite.tsx`
(CRLF), `apps/web/tests/routes/login.test.tsx` (CRLF), `register.test.tsx` (LF), `invite.test.tsx`
(LF), `admin-login.test.tsx` (LF).

- [ ] `login.tsx`: rol kartları bloğu ile `<form>` arasına `<GoogleIleDevamDugmesi next={from ??
  undefined} secilenRol={secilenRol} ayiriciMetni={AUTH_METIN.sosyal.veyaGiris} />` (form DIŞINDA;
  `from` = `guvenliFrom(location.state.from)` — mevcut hesaplama bileşen gövdesine çıkarılır).
- [ ] `register.tsx`: `<form>` kök olduğundan yapı: dış `<div className="flex flex-col gap-6">` →
  başlık bloğu + `<GoogleIleDevamDugmesi ayiriciMetni={AUTH_METIN.sosyal.veyaKayit} />` + mevcut
  `<form>` (başlık bloğu formdan dışarı taşınır; h1 sayısı 1 kalır; `register-turnstile.test`
  etkilenmez).
- [ ] `invite.tsx`: `existingAccount` dalında "farklı hesap" metninin ÜSTÜNE `<GoogleIleDevamDugmesi
  next={`/invite/${inviteToken}`} ayiriciMetni={AUTH_METIN.sosyal.veyaSifre} />`; kayıt formu dalında
  `hesapOlusturAciklama` paragrafının ALTINA, `<form>`un ÜSTÜNE `ayiriciMetni={AUTH_METIN.sosyal.
  veyaDavet}` ile; oturumlu + eşleşmeyen dalda `farkliHesap` paragrafının altına ikinci paragraf
  `AUTH_METIN.invite.googleFarkliHesap`; `cikisVeGiris` → `navigate('/login', { replace: true, state:
  { from: `/invite/${inviteToken}` } })`.
- [ ] Testler (her dosyada `vi.stubEnv('VITE_GOOGLE_GIRIS', '1')` ile ayrı `describe`; bayraksız
  mevcut testler aynen): login — düğme var, tıklama `signInWithGoogle(undefined)`; `state.from=
  '/children'` ile `signInWithGoogle('/children')`; rol kartı seçiliyken sessionStorage işareti yazılır;
  **şifre alanında Enter → `signIn` çağrılır, `signInWithGoogle` ÇAĞRILMAZ** (Review Focus 1);
  `getByLabelText('E-posta', { exact: false })` TEK eşleşme. register — düğme var; **ad alanında Enter
  → `signUpOwner`, `signInWithGoogle` yok**; h1 tam 1. invite — geçerli davet + oturumsuz: düğme
  `signInWithGoogle('/invite/<token>')`; `existingAccount` dalında düğme var; oturumlu + eşleşmeyen:
  `googleFarkliHesap` görünür ve "Çıkış yapıp giriş yap" → `navigate('/login', state.from)`.
  admin-login — bayrak açıkken bile `queryByRole('button', { name: 'Google ile devam et' })` null.
- [ ] `npx vitest run tests/routes/login.test.tsx tests/routes/register.test.tsx tests/routes/invite.test.tsx
  tests/routes/admin-login.test.tsx tests/routes/login-turnstile.test.tsx tests/routes/register-turnstile.test.tsx
  tests/routes/auth-h1-sozlesmesi.test.tsx tests/legal-lazy-guard.test.ts tests/appshell-lazy-guard.test.ts`
  yeşil; `tsc` 0.

### T9 — Dönüş sayfası `/auth/callback` + router + h1 sözleşmesi (Sonnet-B)

**Files:** Create: `apps/web/src/routes/auth/callback.tsx` (LF), `apps/web/tests/routes/callback.test.tsx`
(LF). Modify: `apps/web/src/routes/router.tsx` (CRLF), `apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx`
(LF).

**Consumes:** T6 (`AUTH_METIN.callback`, `tuketBekleyenRol`, `silBekleyenRol`,
`isaretleGirisRolKontrolu`).

- [ ] Sayfa mantığı (spec §4.4):

```tsx
// routes/auth/callback.tsx — G108. Oturumdan bağımsız AuthLayout dalında; RedirectIfAuth/RequireAuth DIŞI.
export default function CallbackPage() {
  const { status } = useSession();
  const [params] = useSearchParams();
  const next = guvenliFrom(params.get('next'));
  // Mount'ta BİR KEZ: hash + sorgu hata parametreleri (auth-js hata durumunda hash'i temizlemez).
  const [hata] = useState(() => adresHatasiOku(window.location));
  useEffect(() => {
    if (status === 'anonymous') {
      silBekleyenRol();
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (status === 'authenticated') {
      const rol = tuketBekleyenRol();
      if (rol) isaretleGirisRolKontrolu(rol);
    }
  }, [status]);
  if (status === 'loading') return <Bekliyor />;                 // h1 + Skeleton + tamamlaniyor
  if (status === 'authenticated') return <Navigate to={next ?? '/'} replace />;
  return <Hata hata={hata} next={next} />;                       // EmptyState titleAs="h1"
}
```

  `adresHatasiOku(loc)` saf yardımcı (aynı dosyada export): `URLSearchParams` ile hash (`#` sonrası)
  ve `search`ten `error`, `error_code`, `error_description` okur → `{ error, errorCode } | null`.
  Metin seçimi: `errorCode === 'provider_email_needs_verification'` → `epostaDogrulanmamis`; `error
  === 'access_denied'` → `iptal`; diğer → `genel`. Eylem: `next?.startsWith('/invite/')` → `Button
  asChild` `Link to={next}` "Davete dön", değilse `Link to="/login"` "Girişe dön".
- [ ] `router.tsx`: `const CallbackPage = lazy(() => import('./auth/callback'));` ve oturumdan bağımsız
  AuthLayout dalına `{ path: '/auth/callback', element: suspended(<CallbackPage />) }` (`/invite/:token`
  satırından sonra, `/admin/login`'den önce) + yorum (G108; RedirectIfAuth/RequireAuth dışı gerekçesi).
- [ ] Test önce (`callback.test.tsx`; `vi.mock` use-session + auth/api + giris-rolleri;
  `createMemoryRouter` ile `/auth/callback?next=…` ve `window.location.hash` ayarı): `loading` →
  iskelet + h1 "Google ile giriş"; `authenticated` + `next=/children?sekme=x#y` → `/children?sekme=x#y`
  hedefli Navigate (**Review Focus 4**); `next=//kotu.example` → `/`; `anonymous` + hash `error=
  access_denied` → iptal metni + "Girişe dön"; `error_code=provider_email_needs_verification` → e-posta
  metni; `anonymous` + hash `access_token=x` (hata parametresi yok) → genel metin ve `window.location.
  hash === ''`; `next=/invite/abc` hata dalı → "Davete dön" `/invite/abc`; başarıda sessionStorage
  bekleyen rol `isaretleGirisRolKontrolu` ile çevrilir ve silinir; hatada silinir. `auth-h1-sozlesmesi`
  +2 render noktası (callback bekleme / hata; dosya başı sayım yorumu 16 → 18 — Koşu C'de 20 olur).
- [ ] Kırmızı → uygulama → yeşil; `npx vitest run tests/routes/callback.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx
  tests/routes/router-admin-login-guard.test.ts tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts`
  yeşil; `tsc` 0; `grep -c "auth/callback" apps/web/src/routes/router.tsx` → 1.

### T10 — Sentry hash temizliği (Sonnet-B)

**Files:** Modify: `apps/web/src/lib/sentry.ts` (CRLF), `apps/web/tests/lib/sentry.test.ts` (CRLF).

- [ ] Test önce (mevcut 11 `it`e ek): `beforeBreadcrumb`: `data.url = 'https://x/auth/callback#access_token=a&refresh_token=b'`
  → `'https://x/auth/callback'`; `data.to = '/auth/callback?next=%2Fx#access_token=a'` → `'/auth/callback'`
  (`?` ve `#` hangisi önce gelirse); `beforeSend`: `event.request.url` `'https://x/auth/callback#access_token=a'`
  → `'https://x/auth/callback'`; `event.breadcrumbs[0].data.url` aynı kural; `request` yoksa hata yok.
- [ ] Uygulama: ortak yardımcı `const kirp = (deger: string) => { const i = [deger.indexOf('?'),
  deger.indexOf('#')].filter((n) => n >= 0); return i.length ? deger.slice(0, Math.min(...i)) : deger; }`;
  `beforeBreadcrumb` string değerlerde `kirp`; `beforeSend` → `if (event.request?.url) event.request.url =
  kirp(event.request.url);` + `for (const b of event.breadcrumbs ?? []) { … b.data string değerleri kirp }`.
  Dosya başı yorumuna G108 paragrafı (token hash'te; implicit akış bedeli).
- [ ] `npx vitest run tests/lib/sentry.test.ts` yeşil; CRLF korundu; `grep -c "'#'" apps/web/src/lib/sentry.ts`
  → ≥ 1 (taban 0).

### Koşu B kabul ölçütleri

1. Opus kapısı: `tsc` 0; tam vitest yeşil (dosya sayısı 486 + 4 yeni: auth-api-google, sosyal-giris-isareti,
   sosyal-giris, callback); `npx vitest run tests/design-guard.test.ts tests/h1-parite-guard.test.ts
   tests/legal-lazy-guard.test.ts tests/appshell-lazy-guard.test.ts tests/satir-atif-bekcisi.test.ts
   tests/https-guard.test.ts tests/firebase-guard.test.ts` yeşil.
2. Bayrak yokken (varsayılan test ortamı) `/login`, `/register`, `/invite` DOM'unda "Google ile devam
   et" YOK; bayrak varken var; `/admin/login`'de hiçbir koşulda yok (T8 testleri).
3. `grep -rn "type=\"button\"" apps/web/src/features/auth/components/sosyal-giris.tsx` → ≥ 1;
   `grep -c "select_account" apps/web/src/features/auth/api.ts` → 1; `grep -rl "google-g.svg"
   apps/web/src` → yalnız `sosyal-giris.tsx`; `apps/web/public/google-g.svg` var ve `<svg` ile başlar.
4. CSP değişmedi: `git diff --name-only` `apps/web/public/_headers` içermez.
5. `git status` yalnız Koşu B kapsamındaki dosyalar; satır sonları §2; `git diff --check` temiz.
6. e2e ve build KOŞULMAZ (Koşu E / Fable).

### Koşu B sonuç kaydı (2026-10-14)

- Koşu `wf_e1ff504a-d4b` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,57 M token, 396
  araç çağrısı, ≈ 66 dk.
- Opus kapısı: tsc 0; tam vitest **490 dosya / 9 176 test** (+4 dosya / +93 test); lint 0; bekçi seti
  (`sentry-fe-redaksiyon-guard` dahil) 9 dosya / 197 test; kırmızı-önce HEAD ağacına karşı yeniden
  üretildi; grep ölçütleri (`signInWithOAuth` 1, `select_account` 1, `sosyal:` 1, `GoogleIleDevamDugmesi`
  2/2/3, router `auth/callback` 2, sentry `'#'` 1, sentry.test `it(` 17, auth-h1 18). Fable kapısı: build,
  lint, tsc, bütçe **247,92 KB** / 260, `check-security-headers`; gerçek tarayıcıda `/login` ve
  `/register` 375 px + 1280 px (düğme rol kartları ile form arasında, ayırıcı düz metin, form dışı).
- Fable bulgusu (1, düşük): `apps/web/vite.config.ts` `DOM_TS` bakım notu "DOM kullanan .test.ts bu listeye
  eklenir" derken iki yeni `.test.ts` docblock (`// @vitest-environment jsdom`, emsal
  `use-satir-secimi.test.ts`) kullandı → Koşu C Sonnet-B notu genişletir (docblock seçeneği + üç emsal).
- Bölme notları / dersler: `sentry-fe-redaksiyon-guard` `lib/sentry.ts` yorumunda `beforeSend(` dizgesini
  yasaklar; `router-admin-login-guard` ve `appshell-lazy-guard` `indexOf` ile ilk geçişi ölçer (yorumlara
  bekçi dizgeleri yazılmaz); vitest otomatik mock dizileri boşaltır (`GIRIS_ROL_KARTLARI` yerine literal
  küme + `import type`); `cikisVeGiris` etiketi gerçekte "Çıkış yapıp doğru hesapla gir"; callback
  `replaceState(window.history.state, …)` (react-router idx/key korunur); davet sayfasındaki Google ipucu
  bayrağa bağlı; düğme bileşeni dış/iç olarak bölündü (hook'lar içte).

### Koşu B kapsamı / yasakları

Sonnet-A: `apps/web/src/features/auth/api.ts`, `messages.ts`, `sosyal-giris-isareti.ts` (yeni),
`components/sosyal-giris.tsx` (yeni), `apps/web/public/google-g.svg` (yeni), `routes/auth/login.tsx`,
`register.tsx`, `invite.tsx`, `tests/features/auth-api-google.test.ts` (yeni),
`tests/features/sosyal-giris-isareti.test.ts` (yeni), `tests/features/sosyal-giris.test.tsx` (yeni),
`tests/routes/login.test.tsx`, `register.test.tsx`, `invite.test.tsx`, `admin-login.test.tsx`.
Sonnet-B: `routes/auth/callback.tsx` (yeni), `routes/router.tsx`, `lib/sentry.ts`,
`tests/routes/callback.test.tsx` (yeni), `tests/routes/auth-h1-sozlesmesi.test.tsx`,
`tests/lib/sentry.test.ts`.
Yasaklar: `routes/auth/admin-login.tsx` (düğme konmaz); `components/ui/**`; `public/_headers`;
`routes/guards.tsx`, `mfa-gate.tsx` (Koşu C); `features/legal/**` (Koşu D); `styles/app.css`.

## 5. Koşu C — Giriş sonrası kapı (şifre yenileme + hukuki onay)

### T11 — `sifre-yenileme.ts` saf işlev (Sonnet-A)

**Files:** Create: `apps/web/src/features/auth/sifre-yenileme.ts` (LF),
`apps/web/tests/features/sifre-yenileme.test.ts` (LF).

**Interfaces (produces):** `sifreYenilemeGerekli(user: User | null | undefined): boolean` ·
`googleKimlikId(user: User | null | undefined): string | null`.

- [ ] Test önce: `identities` `[email(created 2026-01-01), google(created 2026-02-01)]`, `user_metadata`
  `{}` → `true`; aynı + `user_metadata.google_sifre_yenilendi === google.identity_id` → `false`; yalnız
  `google` → `false`; `[google(2026-01-01), email(2026-02-01)]` → `false`; `identities` yok / boş →
  `false`; **`created_at` eksik ya da eşit** → `false` (Review Focus 2); `googleKimlikId` google
  kimliğinin `identity_id`'sini, yoksa `null`.
- [ ] Uygulama:

```ts
export function googleKimlikId(user: User | null | undefined): string | null {
  const g = user?.identities?.find((i) => i.provider === 'google');
  return g?.identity_id ?? null;
}
export function sifreYenilemeGerekli(user: User | null | undefined): boolean {
  const kimlikler = user?.identities ?? [];
  const google = kimlikler.find((i) => i.provider === 'google');
  const eposta = kimlikler.find((i) => i.provider === 'email');
  if (!google || !eposta || !google.created_at || !eposta.created_at) return false;
  const gZ = Date.parse(google.created_at), eZ = Date.parse(eposta.created_at);
  if (Number.isNaN(gZ) || Number.isNaN(eZ) || !(eZ < gZ)) return false;
  const isaret = (user?.user_metadata as Record<string, unknown> | undefined)?.google_sifre_yenilendi;
  return isaret !== google.identity_id;
}
```

- [ ] Kırmızı → yeşil; `tsc` 0.

### T12 — `GirisSonrasiKapi` + `/auth/sifre-yenile` sayfası (Sonnet-A)

**Files:** Create: `apps/web/src/routes/giris-sonrasi-kapi.tsx` (LF), `apps/web/src/routes/auth/sifre-yenile.tsx`
(LF), `apps/web/tests/routes/giris-sonrasi-kapi.test.tsx` (LF), `apps/web/tests/routes/sifre-yenile.test.tsx`
(LF).

**Consumes:** T6 (`yeniSifreBelirle`, `digerOturumlariKapat`), T11, T14 (`hukukiOnayDurumuQueryOptions`,
`hukukiOnayAnahtari`, `LEGAL_METIN.kapi`), mevcut `platformDuyuruKeys.aktif(hedef)` +
`fetchActivePlatformAnnouncements(hedef)` (`features/platform-duyuru/api.ts`; `hedef` `'tumu' |
'personel' | 'veli'`, dönüş `PlatformDuyuru[]` `tur: 'bilgi' | 'uyari' | 'bakim'`), `useOrganization`
(`status: 'loading' | 'ready' | 'error'`, `organization?.destekOturumu`), `AUTH_METIN.sifreYenile` (T14'te messages.ts
Sonnet-B'de: `sifreYenile = { baslik: 'Yeni şifre belirleyin', aciklama: 'Hesabınız Google ile ilk kez
bağlandı. Bu hesapta daha önce belirlenmiş bir şifre var. Şifreyi siz belirlemediyseniz başkası hesabınıza
girebilir; güvenlik için şimdi yeni bir şifre belirleyin. Diğer cihazlardaki oturumlar kapatılacak.',
kaydet: 'Yeni şifreyi kaydet', cikis: 'Çıkış yap' }`).

**Interfaces (produces):** `export function GirisSonrasiKapi(): ReactElement` (lazy ile `.then((m) =>
({ default: m.GirisSonrasiKapi }))` kalıbı) · `/auth/sifre-yenile` default export.

- [ ] Kapı (spec §4.5 + §4.9):

```tsx
export function GirisSonrasiKapi() {
  const location = useLocation();
  const { session } = useSession();
  const org = useOrganization();                       // status, organization
  const user = session?.user ?? null;
  const userId = user?.id ?? null;
  // Adım 1 — eşzamanlı, muafiyet yok.
  if (sifreYenilemeGerekli(user)) return <Navigate to="/auth/sifre-yenile" replace state={{ from: tamYol(location) }} />;
  // Adım 2 — muafiyetler: destek oturumu, aktif bakım duyurusu.
  const destek = Boolean(org.organization?.destekOturumu);
  const duyuru = useQuery({
    queryKey: platformDuyuruKeys.aktif('tumu'),
    queryFn: () => fetchActivePlatformAnnouncements('tumu'),
    enabled: !destek,
  });
  const onay = useQuery({ ...hukukiOnayDurumuQueryOptions(userId ?? ''), enabled: Boolean(userId) && !destek });
  if (org.status === 'loading') return <FullPageLoading />;
  if (destek) return <Outlet />;
  const bakim = (duyuru.data ?? []).some((d) => d.tur === 'bakim');
  if (duyuru.isPending && !duyuru.data) return <FullPageLoading />;
  if (bakim) return <Outlet />;
  if (onay.isPending && !onay.data) return <FullPageLoading />;
  if (onay.isError && !onay.data) return <OnayDurumuHatasi onTekrar={() => void onay.refetch()} />; // EmptyState titleAs="h1"
  if ((onay.data?.eksikTurler.length ?? 0) > 0) return <Navigate to="/auth/hukuki-onay" replace state={{ from: tamYol(location) }} />;
  return <Outlet />;
}
```

  (`platformDuyuruKeys` ve `fetchActivePlatformAnnouncements` `features/platform-duyuru/api.ts`'in
  mevcut dışa aktarımlarıdır; hedef `'tumu'` — RPC `hedef = 'tumu'` satırlarını döndürür, bakım
  duyuruları tüm kullanıcılara yayınlanır; yalnız personel ya da veli hedefli bir bakım duyurusu kapıyı
  muaf tutmaz — kabul edilen kenar, kapı testine yazılmaz. Hook sırası koşulsuz: `useQuery`ler her
  render'da çağrılır, yalnız `enabled` değişir.)
- [ ] Sayfa `/auth/sifre-yenile`: `<h1>` + açıklama + RHF form (`resetPasswordSchema`, `SifreAlani` ×2,
  `FormField`) + "Yeni şifreyi kaydet" (`loading`) + "Çıkış yap" (`signOut` → `/login`). Gönderim:
  `const kimlik = googleKimlikId(session?.user)` (null → `FormHata` genel); `await yeniSifreBelirle(p,
  kimlik)`; `await digerOturumlariKapat()`; `navigate(guvenliFrom(state.from) ?? '/', { replace: true })`.
  Hata → `FormHata(mapAuthError)`; `signOut others` hatası da `FormHata` (şifre yine değişmiş olur —
  metinde belirtilmez; kullanıcı yeniden dener → `USER_UPDATED` sonrası kapı zaten geçer).
- [ ] Testler: giris-sonrasi-kapi.test — (adım 1) gerekli → `/auth/sifre-yenile` + `state.from`
  (destek oturumunda ve bakımda da); (adım 2) tam → Outlet; eksik → `/auth/hukuki-onay`; `destekOturumu`
  dolu → Outlet ve onay sorgusu `enabled:false` (queryFn çağrılmaz); aktif `bakim` → Outlet; onay hatası +
  veri yok → "Onay durumu okunamadı" + "Tekrar dene" `refetch`; yükleniyor → `FullPageLoading`;
  **onay sonrası `resetQueries` → yeniden mount → yönlendirmez** (QueryClient'ta önce eksik veri, sonra
  `resetQueries`, queryFn ikinci çağrıda tam döner). sifre-yenile.test — şema hataları; başarıda
  `yeniSifreBelirle('…', 'kimlik-1')` → `digerOturumlariKapat()` SIRAYLA → navigate `from`; `updateUser`
  hatası → FormHata, `digerOturumlariKapat` çağrılmaz; "Çıkış yap" → `signOut` + `/login`; h1 tam 1.
- [ ] Kırmızı → yeşil; `tsc` 0.

### T13 — `/auth/hukuki-onay` sayfası (Sonnet-B)

**Files:** Create: `apps/web/src/routes/auth/hukuki-onay.tsx` (LF), `apps/web/tests/routes/hukuki-onay.test.tsx`
(LF).

**Consumes:** T14 (`hukukiOnayVer`, `hukukiOnayAnahtari`, `LEGAL_METIN.onaySayfasi`), T5
(`legalAcceptSchema`), `HukukOnayKutulari`, `HUKUKI_METIN_SURUMLERI`.

- [ ] Sayfa: `<h1>` `LEGAL_METIN.onaySayfasi.baslik`; açıklama; iki satır sürüm (`LEGAL_METIN.baslik[tur]`
  + `LEGAL_METIN.modal.surum(HUKUKI_METIN_SURUMLERI[tur])`); RHF `legalAcceptSchema` + `HukukOnayKutulari`;
  "Devam et" (`loading={isSubmitting}`, `disabled` iken ikinci tıklama yok); "Çıkış yap". Gönderim:
  `await hukukiOnayVer()` → `await queryClient.resetQueries({ queryKey: hukukiOnayAnahtari(userId) })` →
  `navigate(guvenliFrom(state.from) ?? '/', { replace: true })`; hata: `ortakHataMetni(e) ?? mapAuthError(e)`
  → `FormHata`.
- [ ] Test önce: kutular işaretsiz → iki `role="alert"`; işaretli → `hukukiOnayVer` 1 kez,
  `resetQueries` `['user', uid, 'hukuki-onay']` ile, navigate `from`; **gönderim sürerken ikinci
  tıklama → `hukukiOnayVer` yine 1 kez** (Review Focus 3); hata (`Error('salt_okuma')`) → destek
  oturumu ortak metni; "Çıkış yap" → `signOut` + `/login`; h1 tam 1.
- [ ] Kırmızı → yeşil; `tsc` 0.

### T14 — `features/legal/api.ts`, metinler, router yerleşimi, bekçi, ipuçları (Sonnet-B)

**Files:** Create: `apps/web/src/features/legal/api.ts` (LF), `apps/web/tests/features/legal-api.test.ts`
(LF), `apps/web/tests/routes/router-giris-sonrasi-kapi-guard.test.ts` (LF). Modify:
`apps/web/src/features/legal/messages.ts` (LF), `apps/web/src/features/auth/messages.ts` (CRLF),
`apps/web/src/routes/router.tsx` (CRLF), `apps/web/src/routes/no-organization.tsx` (CRLF),
`apps/web/src/routes/auth/verify-email.tsx` (CRLF), `apps/web/tests/routes/no-organization.test.tsx`
(LF), `verify-email.test.tsx` (LF), `auth-h1-sozlesmesi.test.tsx` (LF).

**Interfaces (produces):**
- `hukukiOnayAnahtari(userId: string) => ['user', userId, 'hukuki-onay'] as const`;
  `hukukiOnayDurumuQueryOptions(userId: string)` → `queryOptions({ queryKey: hukukiOnayAnahtari(userId),
  queryFn })`, `queryFn`: `supabase.from('user_legal_acceptances').select('metin_turu, surum')` (RLS kendi
  satırları; `error` → `throw new Error('bilinmeyen')`) → `{ eksikTurler: HukukiMetinTuru[] }` (her tür
  için `surum === HUKUKI_METIN_SURUMLERI[tur]` satırı yoksa eksik); `hukukiOnayVer(): Promise<void>` →
  `supabase.rpc('hukuki_onay_ver', { p_aydinlatma_surum: HUKUKI_METIN_SURUMLERI.platform_aydinlatma,
  p_kosullar_surum: HUKUKI_METIN_SURUMLERI.kullanim_kosullari })`; `error` → `throw new Error(error.message)`.
- `LEGAL_METIN.onaySayfasi = { baslik: 'Güncel metinleri onaylayın', aciklama: "Devam etmeden önce Platform
  Aydınlatma Metni'ni okumanız ve Kullanım Koşulları'nı kabul etmeniz gerekiyor. Metinler güncellendiğinde
  bu ekran bir kez daha görünür.", devam: 'Devam et', cikis: 'Çıkış yap' }`; `LEGAL_METIN.kapi = {
  hataBaslik: 'Onay durumu okunamadı', hataAciklama: 'Hukuki onay kayıtlarınıza ulaşılamadı. Bağlantınızı
  kontrol edip tekrar deneyin.', tekrarDene: 'Tekrar dene' }`.
- `AUTH_METIN.sifreYenile` (T12'deki metinler) · `AUTH_METIN.noOrganization.oturumEposta: (e: string) =>
  `Oturum açık hesap: ${e}`` · `.davetIpucu: 'Bir okulun velisi ya da personeliyseniz okulun size
  gönderdiği davet bağlantısını kullanın; davet bu e-posta adresine gönderilmiş olmalı.'` ·
  `AUTH_METIN.verifyEmail.googleIpucu: 'E-posta gelmiyorsa bu adres daha önce Google ile kullanılmış
  olabilir; giriş sayfasındaki "Google ile devam et" seçeneğini deneyin.'`.

- [ ] `router.tsx` (spec §5.5): `const GirisSonrasiKapi = lazy(() => import('./giris-sonrasi-kapi').then((m) =>
  ({ default: m.GirisSonrasiKapi })));`, `SifreYenilePage`, `HukukiOnayPage` lazy; `MfaChallengeGate`
  çocukları yeniden düzenlenir: `[ { element: <AuthLayout />, children: [ { path: '/auth/sifre-yenile' },
  { path: '/auth/hukuki-onay' } ] }, { element: suspended(<GirisSonrasiKapi />), children: [ /onboarding,
  { element: <RequireOrg /> … } ] }, { element: <RequirePlatformAdmin /> … (DOKUNULMAZ) } ]`. Yorumlar G108
  (neden MFA içinde / kapı dışında; platform dalı dışında).
- [ ] `router-giris-sonrasi-kapi-guard.test.ts` (`router-admin-login-guard` kalıbı, `?raw`): `GirisSonrasiKapi`
  lazy tanımlı; `suspended(<GirisSonrasiKapi />)` dizini `suspended(<MfaChallengeGate />)` dizininden
  BÜYÜK ve `element: <RequireOrg />` dizininden KÜÇÜK; `'/auth/sifre-yenile'` ve `'/auth/hukuki-onay'`
  dizinleri `MfaChallengeGate` dizininden büyük ve `GirisSonrasiKapi` dizininden küçük;
  `<RequirePlatformAdmin />` dizini `RequireOrg` dizininden büyük (kapı bloğu dışında: kapı bloğunun
  kapanışını `// G108 kapı bloğu sonu` yorum işaretiyle sabitle ve bu işaretin dizini
  `RequirePlatformAdmin` dizininden küçük olsun); `'/auth/callback'` dizini `element: <RequireAuth />`
  dizininden küçük; `'/hukuki/aydinlatma'` ve `'/hukuki/kosullar'` (Koşu D; bu koşuda yalnız
  `'/auth/callback'`, `'/auth/sifre-yenile'`, `'/auth/hukuki-onay'` iddiaları).
- [ ] `no-organization.tsx`: `useSession()`; `EmptyState`'in `action` bloğunun ÜSTÜNE bir `<div className=
  "flex flex-col gap-1 text-caption text-natural-text-secondary">` (iki `<p>`: `oturumEposta(email)`
  — e-posta yoksa satır gizli — ve `davetIpucu`); mevcut testler + `auth-h1-sozlesmesi` iki nokta
  `useSession` mock'u ile güncellenir. `verify-email.tsx`: açıklama altına `<p className="text-caption
  text-natural-text-muted">{AUTH_METIN.verifyEmail.googleIpucu}</p>`; `verify-email.test` ek iddia.
- [ ] `legal-api.test.ts`: `hukukiOnayVer` rpc adı + `p_` anahtarları güncel sürümlerle; hata → `Error`;
  `hukukiOnayDurumuQueryOptions`: tam → `[]`; biri eksik → `['kullanim_kosullari']`; boş → iki tür;
  `queryKey` `['user', uid, 'hukuki-onay']`.
- [ ] `auth-h1-sozlesmesi`: +2 (sifre-yenile, hukuki-onay) → 20; dosya başı sayım yorumu güncellenir.
- [ ] `apps/web/vite.config.ts` (Koşu B bulgusu): `DOM_TS` BAKIM KURALI yorumuna ikinci seçenek — "ya da
  dosyanın ilk satırında `// @vitest-environment jsdom` docblock'u (emsal: `tests/features/
  use-satir-secimi.test.ts`, `auth-api-google.test.ts`, `sosyal-giris-isareti.test.ts`)"; kod değişmez,
  yalnız yorum (yorum satırları dahil ölçülür: `grep -c "vitest-environment" apps/web/vite.config.ts` → 1,
  taban 0).
- [ ] `npx vitest run tests/features/legal-api.test.ts tests/routes/router-giris-sonrasi-kapi-guard.test.ts
  tests/routes/no-organization.test.tsx tests/routes/verify-email.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx
  tests/routes/router-admin-login-guard.test.ts tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts`
  yeşil; `tsc` 0; `grep -c "GirisSonrasiKapi" apps/web/src/routes/router.tsx` → ≥ 2 (taban 0).

### Koşu C kabul ölçütleri

1. Opus kapısı: `tsc` 0; tam vitest yeşil (+6 yeni dosya: sifre-yenileme, giris-sonrasi-kapi, sifre-yenile,
   hukuki-onay, legal-api, router-giris-sonrasi-kapi-guard + güncellenen 3 — Koşu C bulgusu: ilk metin
   "+7 / güncellenen 4" diyordu); `auth-h1-sozlesmesi` 20 `it`; bekçi seti (design / h1-parite /
   legal-lazy / appshell-lazy / satir-atif / https / firebase) yeşil.
2. Router yerleşimi: T14 kaynak bekçisi yeşil; `grep -n "RequirePlatformAdmin" apps/web/src/routes/router.tsx`
   satırı `GirisSonrasiKapi` bloğunun dışında (bekçi ölçer).
3. Kapı davranışı T12 testleriyle; `resetQueries` iddiası T13 + T12'de; `hukukiOnayVer` `p_` anahtarları T14'te.
4. `git status` yalnız Koşu C dosyaları; satır sonları §2; `git diff --check` temiz. e2e / build KOŞULMAZ.

### Koşu C sonuç kaydı (2026-10-14)

- Koşu `wf_e202980b-7b5` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,70 M token, 445
  araç çağrısı, ≈ 77 dk.
- Opus kapısı: tsc 0; tam vitest **496 dosya / 9 273 test** (+6 dosya / +97 test); lint 0; bekçi seti 9
  dosya / 197 test; router yerleşimi TypeScript AST'siyle doğrulandı (iki sayfa MFA içinde / kapı dışında;
  `/onboarding` + okul ağacı kapı içinde; `/admin` ve `/auth/callback` dışında; taşınan 219 satırlık blok
  HEAD ile bayt düzeyinde aynı); 16 metin karttakiyle NFC bayt düzeyinde aynı; kapı testleri 8 ardışık
  koşuda kararlı. Fable kapısı: build, lint, tsc, bütçe, başlıklar (aşağıdaki commit); gerçek tarayıcıda
  onay kapısı akışı (demo hesabın onay satırları silinerek) — §8'e eklenir.
- Ret dışı Sonnet bulguları (Koşu D'ye devredildi, Sonnet-B T16b): (orta) `sifre-yenile.tsx` G61
  sunucu-hatası odak iadesi yok; (düşük) `hukuki-onay.tsx` aynı; (düşük) `hukuki-onay.tsx` başlık yorumu
  "ağ hatası → bağlantı metni" diyor, kod genel metne düşüyor; (düşük) `sifre-yenile.tsx`
  `digerOturumlariKapat` hatasından sonra yeniden denemede değiştirilen şifre sessizce yok sayılıyor.
- Fable bulguları (2, düşük): (1) plan sayı hatası "+7 / 497 / güncellenen 4" → "+6 / 496 / 3"
  (düzeltildi); (2) kartlardaki `grep -c $'\r'` komutu Git Bash'te (GNU grep 3.0) CRLF dosyada 0 döner,
  `$(…)` içinde satır sayısını verir → ölçüm `grep -c -U $'\r'` ya da bayt sayan node betiğiyle; `git
  ls-files --eol` kanıt olarak yeterli (hafıza `kart-yazim-olcumleri` dersi).
- Kartlara eklenen inceltmeler (Opus bölme; Fable kabul etti): adım-2 sorgularının `enabled`'ına
  `!yenilemeGerekli`; `/auth/sifre-yenile`'de `digerOturumlariKapat` hatasından sonra yeniden denemede
  `yeniSifreBelirle` tekrarlanmaz (`useRef` — `same_password` tuzağı); `/verify-email` ipucu bayrağa bağlı;
  `hukukiOnayDurumuQueryOptions` sorgusuna `.eq('user_id', userId)`; kaynak bekçisine iki iddia; şifre
  alanlarında `AUTH_METIN.reset` göster/gizle etiketleri; kapı testine "karşı kanıt" testi.

### Koşu C kapsamı / yasakları

Sonnet-A: `features/auth/sifre-yenileme.ts` (yeni), `routes/giris-sonrasi-kapi.tsx` (yeni),
`routes/auth/sifre-yenile.tsx` (yeni), `tests/features/sifre-yenileme.test.ts` (yeni),
`tests/routes/giris-sonrasi-kapi.test.tsx` (yeni), `tests/routes/sifre-yenile.test.tsx` (yeni).
Sonnet-B: `features/legal/api.ts` (yeni), `features/legal/messages.ts`, `features/auth/messages.ts`,
`apps/web/vite.config.ts` (yalnız `DOM_TS` yorumu),
`routes/auth/hukuki-onay.tsx` (yeni), `routes/router.tsx`, `routes/no-organization.tsx`,
`routes/auth/verify-email.tsx`, `tests/features/legal-api.test.ts` (yeni),
`tests/routes/hukuki-onay.test.tsx` (yeni), `tests/routes/router-giris-sonrasi-kapi-guard.test.ts` (yeni),
`tests/routes/no-organization.test.tsx`, `tests/routes/verify-email.test.tsx`,
`tests/routes/auth-h1-sozlesmesi.test.tsx`.
Yasaklar: `routes/guards.tsx`, `routes/mfa-gate.tsx` (kalıp; değiştirilmez); `features/auth/api.ts`
(Koşu B'de yazıldı); `features/platform-duyuru/**` (yalnız tüketilir); `components/ui/**`;
`routes/auth/dogrulama.tsx`.

## 6. Koşu D — Hukuki sayfalar, altbilgi bağlantıları, Hesabım "Giriş yöntemi"

### T15 — Ortak gövde, modal, altbilgi bağlantıları, açık sayfalar, bekçiler (Sonnet-A)

**Files:** Create: `apps/web/src/features/legal/components/platform-metin-govdesi.tsx` (LF),
`apps/web/src/routes/hukuki/metin.tsx` (LF), `apps/web/tests/routes/hukuki-metin.test.tsx` (LF). Modify:
`apps/web/src/features/legal/components/platform-metin-modal.tsx` (LF), `hukuk-altbilgi.tsx` (LF),
`apps/web/src/features/legal/messages.ts` (LF), `apps/web/src/routes/router.tsx` (CRLF),
`apps/web/tests/legal-lazy-guard.test.ts` (LF), `apps/web/tests/h1-parite-guard.test.ts` (CRLF),
`apps/web/tests/features/legal-altbilgi.test.tsx` (LF), `apps/web/tests/routes/router-giris-sonrasi-kapi-guard.test.ts`
(LF; `/hukuki/*` iddiaları eklenir).

**Interfaces (produces):** `PlatformMetinGovdesi({ tur }: { tur: HukukiMetinTuru })` — modaldaki
"mt-4 flex flex-col gap-4" sarmalayıcı (işletmeci bloğu + gövde `<p>`), SÜRÜM SATIRI YOK ·
`LEGAL_METIN.sayfa = { digerMetin: 'Diğer metin', girisDon: 'Girişe dön' }` · rotalar
`/hukuki/aydinlatma`, `/hukuki/kosullar`.

- [ ] `platform-metin-govdesi.tsx`: modalın `<div className="mt-4 flex flex-col gap-4">…</div>` bloğu
  buraya taşınır (`URUN_ADI`, `DESTEK_EPOSTA`, `HUKUKI_METINLER`, `LEGAL_METIN.modal.isletmeci/iletisim`
  burada); `metinler.ts`'i statik import eden TEK dosya. `platform-metin-modal.tsx`: `DialogDescription`
  sürüm satırı KALIR, gövde `<PlatformMetinGovdesi tur={tur} />`; `metinler` importu kalkar.
  `legal-modal.test.tsx` ve `register.test.tsx` DEĞİŞMEDEN yeşil kalmalı (DOM şekli aynı).
- [ ] `hukuk-altbilgi.tsx`: iki `Button` → `Button asChild variant="ghost" size="sm"` içinde `Link
  to="/hukuki/aydinlatma"` / `"/hukuki/kosullar"`; modal lazy importu ve `acik` state'i kalkar; mailto
  aynen. `legal-altbilgi.test.tsx`: "iki bağlantı (href `/hukuki/…`) + mailto"; dialog testleri KALKAR
  (yerine "dialog yok" iddiası); ayırıcı testi aynen; `MemoryRouter` sarmalayıcı.
- [ ] `routes/hukuki/metin.tsx`: `export default function HukukiMetinPage({ tur }: { tur: HukukiMetinTuru })`;
  `on-kayit/index.tsx` üst bloğu (`Logo` 32 + `URUN_ADI` + `PublicTemaDugmesi`), `<main className="mx-auto
  w-full max-w-2xl …">` kart (`rounded-2xl border border-natural-border bg-natural-surface-raised p-6
  shadow-card`), ham `<h1>` `LEGAL_METIN.baslik[tur]`, `<p>` `LEGAL_METIN.modal.surum(HUKUKI_METIN_SURUMLERI[tur])`,
  `<PlatformMetinGovdesi tur={tur} />`, altta `Link` diğer metne (`sayfa.digerMetin` + başlık) ve
  `Link to="/login"` `sayfa.girisDon`. `router.tsx` kök dizisine (`/kura/:kod` komşusu) `const HukukiMetinPage
  = lazy(() => import('./hukuki/metin'));` + iki rota `suspended(<HukukiMetinPage tur="platform_aydinlatma" />)`
  / `"kullanim_kosullari"`.
- [ ] `h1-parite-guard.test.ts`: `ISTISNA_TAM_DOSYA_LISTESI`'ne `'/src/routes/hukuki/metin.tsx', //
  G108 — herkese açık hukuki metin sayfası, kendi kabuğu (kura.tsx emsali)`. `legal-lazy-guard.test.ts`:
  kaynak listesine `platform-metin-govdesi.tsx` ve `routes/hukuki/metin.tsx` (5 → 7); K3 → "platform-metin-
  modal.tsx: `from '../metinler'` YOK, `platform-metin-govdesi` import VAR"; yeni: "platform-metin-govdesi.tsx:
  `from '../metinler'` VAR"; "routes/hukuki/metin.tsx: `metinler` import YOK"; "router.tsx: `hukuki/metin`
  yalnız `lazy(` ile" (router kaynağı `?raw`); altbilgi iddiası: "hukuk-altbilgi.tsx: `platform-metin-modal`
  import YOK (bağlantıya döndü)"; özdenetim sayısı 7.
- [ ] `hukuki-metin.test.tsx`: iki rota `createMemoryRouter` ile; `getAllByRole('heading', { level: 1 })`
  1; sürüm metni; işletmeci bloğu `URUN_ADI`; gövde ilk cümlesi; diğer metin bağlantısı `href`.
- [ ] `npx vitest run tests/features/legal-modal.test.tsx tests/features/legal-altbilgi.test.tsx
  tests/routes/register.test.tsx tests/routes/hukuki-metin.test.tsx tests/legal-lazy-guard.test.ts
  tests/h1-parite-guard.test.ts tests/routes/router-giris-sonrasi-kapi-guard.test.ts tests/ui/auth-layout.test.tsx
  tests/routes/login.test.tsx` yeşil; `tsc` 0; `grep -c "from '../metinler'" apps/web/src/features/legal/
  components/platform-metin-modal.tsx` → 0 (taban 1); `grep -rl "from '../metinler'\|features/legal/metinler"
  apps/web/src | wc -l` → 1 (yalnız govde).

### T16 — Hesabım "Giriş yöntemi" (Sonnet-B)

**Files:** Create: `apps/web/src/features/auth/components/giris-yontemi-bolumu.tsx` (LF). Modify:
`apps/web/src/routes/settings/hesabim/profil.tsx` (LF), `apps/web/src/features/settings/messages.ts` (CRLF),
`apps/web/tests/routes/settings-profile.test.tsx` (CRLF).

**Interfaces (produces):** `GirisYontemiBolumu()` · `SETTINGS_METIN.girisYontemi = { baslik: 'Giriş
yöntemi', aciklama: 'Hesabınıza hangi yollarla girebildiğinizi gösterir. Google ile açılan hesaba şifre
belirleyerek e-postayla da girebilirsiniz.', bagliYontemler: 'Bağlı yöntemler', eposta: 'E-posta ve şifre',
google: 'Google', sifreBelirle: 'Şifre belirle', sifreDegistir: 'Şifreyi değiştir', yeniSifre: 'Yeni şifre',
yeniSifreTekrar: 'Yeni şifre (tekrar)', basarili: 'Şifreniz güncellendi.' }`.

- [ ] Bileşen: `useSession()`; `kimlikler = session?.user.identities ?? []`; liste `<ul>` (`email` →
  `eposta`, `google` → `google`; liste boşsa satır gizli); RHF `resetPasswordSchema` + `SifreAlani` ×2;
  düğme etiketi `email` kimliği varsa `sifreDegistir`, yoksa `sifreBelirle`; gönderim `updatePassword(p)`
  → `toast.success(basarili)` + `form.reset()`; hata `FormHata(mapAuthError)`.
- [ ] `profil.tsx`: `BuSayfada` listesine `{ id: 'ayar-giris-yontemi', ad: SETTINGS_METIN.girisYontemi.baslik }`
  (`ayar-kisisel-bilgiler`den sonra); "Kişisel bilgiler" `Card`'ından sonra `<Card id="ayar-giris-yontemi"
  className="max-w-lg scroll-mt-24"><CardHeader><CardTitle>…</CardTitle></CardHeader><CardContent>
  <GirisYontemiBolumu /></CardContent></Card>`.
- [ ] `settings-profile.test.tsx`: `useSession` mock'u (mevcut mock kalıbı); bölüm listesinde "Giriş
  yöntemi"; `identities: [email]` → "E-posta ve şifre" + "Şifreyi değiştir"; `[google]` → "Google" +
  "Şifre belirle"; gönderim `updatePassword('Yeni12345678')` + toast; **mock session `[google]` →
  `[google, email]` olarak yeniden render → düğme "Şifreyi değiştir", satır "E-posta ve şifre"**
  (Review Focus 5); hata → `role="alert"`.
- [ ] `npx vitest run tests/routes/settings-profile.test.tsx tests/design-guard.test.ts` yeşil; `tsc` 0;
  `grep -c "ayar-giris-yontemi" apps/web/src/routes/settings/hesabim/profil.tsx` → 2 (taban 0).

### T16b — Koşu C'nin ret dışı bulguları: iki auth sayfasında odak iadesi ve yeniden deneme (Sonnet-B)

**Files:** Modify: `apps/web/src/routes/auth/sifre-yenile.tsx` (LF), `apps/web/src/routes/auth/hukuki-onay.tsx`
(LF), `apps/web/src/features/auth/messages.ts` (CRLF), `apps/web/tests/routes/sifre-yenile.test.tsx` (LF),
`apps/web/tests/routes/hukuki-onay.test.tsx` (LF).

- [ ] G61 sunucu-hatası odak iadesi (teknik-mimari §10.3, MFA O7 kalıbı; emsal `reset-password.tsx`
  `form.setFocus('password')`, `register.tsx` `form.setFocus('email')`): `sifre-yenile.tsx` catch dalında
  `setSunucuHata(...)` sonrası `form.setFocus('password', { shouldSelect: true })`; `hukuki-onay.tsx` catch
  dalında `form.setFocus('aydinlatmaOkundu')`.
- [ ] `sifre-yenile.tsx` yeniden deneme: `yeniSifreBelirle` başarılı + `digerOturumlariKapat` hatalı →
  `FormHata` metni `AUTH_METIN.sifreYenile.oturumKapatmaHatasi` ('Yeni şifreniz kaydedildi ama diğer
  cihazlardaki oturumlar kapatılamadı. "Yeni şifreyi kaydet"e yeniden basın; şifre alanları artık
  değiştirilemez.') ve iki şifre alanı `disabled` (form değeri sabitlenir); ikinci gönderim yalnız
  `digerOturumlariKapat()` çağırır (mevcut `useRef` davranışı korunur, değiştirilmiş şifre sessizce yok
  sayılmaz).
- [ ] `hukuki-onay.tsx` başlık yorumu: "ağ hatası → bağlantı metni" cümlesi kaldırılır; gerçek davranış
  yazılır (RPC hatası `Error(message)`; `ortakHataMetni` kodları, aksi genel metin).
- [ ] Testler: `sifre-yenile.test.tsx` — hata sonrası `document.activeElement` ilk şifre alanı;
  `digerOturumlariKapat` reddi → `oturumKapatmaHatasi` metni + alanlar `disabled` + ikinci gönderimde
  `yeniSifreBelirle` çağrı sayısı 1, `digerOturumlariKapat` 2; `hukuki-onay.test.tsx` — hata sonrası odak
  ilk onay kutusunda.
- [ ] Kanıt: `grep -c "setFocus" apps/web/src/routes/auth/sifre-yenile.tsx` → 1 (taban 0); `grep -c
  "setFocus" apps/web/src/routes/auth/hukuki-onay.tsx` → 1 (taban 0); `grep -c "oturumKapatmaHatasi"
  apps/web/src/features/auth/messages.ts` → 1 (taban 0).

### Koşu D kabul ölçütleri

1. Opus kapısı: `tsc` 0; tam vitest yeşil; bekçi seti yeşil (`legal-lazy-guard` 7 dosya, `h1-parite-guard`
   istisnası, `design-guard`).
2. `legal-modal.test.tsx` ve `register.test.tsx` DEĞİŞMEDİ (`git diff --name-only` içermez) ve yeşil.
3. `grep -rl "features/legal/metinler\|from '../metinler'" apps/web/src` → yalnız `platform-metin-govdesi.tsx`.
4. Altbilgi: `grep -c "to=\"/hukuki/" apps/web/src/features/legal/components/hukuk-altbilgi.tsx` → 2
   (taban 0); `grep -c "platform-metin-modal" …/hukuk-altbilgi.tsx` → 0 (taban 1).
5. `git status` yalnız Koşu D dosyaları; satır sonları §2; `git diff --check` temiz. e2e / build KOŞULMAZ.

### Koşu D sonuç kaydı (2026-10-14)

- Koşu `wf_c2f3dec0-491` (dosya yoluyla): **kabul, tur 1**; 6 ajan, ≈ 2,03 M token, 547 araç
  çağrısı, ≈ 105 dk. Tur 0 tek ret nedeni: kart dışı `apps/web/tests/routes/login.test.tsx` ("güven
  şeridi altında hukuk altbilgisi: iki düğme + destek bağlantısı" testi, altbilgi bağlantıya dönünce
  kırıldı) → **DEVİR** düzeltme turu 1'de Sonnet-A'ya (kapsam dışı; iki iddia `link` rolü + `href`,
  başlık ve yorumda "düğme" → "bağlantı"; 4 satır, CRLF korundu) — plan kusuru: altbilgi değişikliğinin
  kıracağı bu dosya Koşu D kapsamına yazılmamıştı (bölme notu 1 öngörmüştü). Dosya sayısı 21 → 22.
- Opus kapısı: tsc 0; tam vitest **497 dosya / 9 313 test** (+1 dosya / +40 test); lint 0; bekçi seti 10
  dosya / 221 test; kırmızı-önce ve mutasyon kanıtları HEAD kopyasında yeniden üretildi; grep ölçütleri
  tuttu (ölçüt 3'ün ham biçimi 4 dosya verir — üçü yorum anışı; niyet `grep -rlE "from '[^']*metinler'"
  apps/web/src` → yalnız govde ile tuttu; "7 dosya" gerçekte 8, "taban 1" gerçekte 3). Fable kapısı:
  build, lint, tsc, bütçe, başlıklar (aşağıdaki commit).
- Fable bulguları (11, ret dışı) ve karşılıkları: (1, orta) `teknik-mimari.md` §5.3 "modal + altbilgi",
  §7.2u "yalnız platform-metin-modal.tsx statik import eder" ve "yeniden-kabul kapısı … BU sürümde YOK"
  satırları kodla çelişiyor → T18; (2) plan ölçüt metni ve sayılar → bu kayıt; (3) 21 → 22 → bu kayıt;
  (4) YASAK dosyalarda dört bayat yorum (`features/legal/metinler.ts`, `components/layout/auth-layout.tsx`,
  `routes/auth/login.tsx`, `tests/features/legal-modal.test.tsx`) → T19b; (5) spec §5.6 "ağ → bağlantı
  metni" uygulanmıyor → spec §5.6 gerçeğe çekildi (RPC hatası genel metin; Fable kararı: davranış
  değişmez); (6) spec §4.7 altbilgi bağlantısı `/register`, `/invite`, `/reset-password` formlarını aynı
  sekmede terk ediyor → Fable kararı: bağlantılar yeni sekmede (`target="_blank" rel="noopener
  noreferrer"`) → T19a; (7) `features/settings/ayar-dizini.ts`'te "Giriş yöntemi" arama kaydı yok →
  T19c; (8) `/hukuki/*` sayfasında gövde modal sınıflarıyla 60vh iç kaydırma kutusunda → T19a
  (`PlatformMetinGovdesi` isteğe bağlı `govdeSinifi` prop'u, sayfa tam akış).
- Görsel tur notu: "Diğer metin: Platform Aydınlatma Metni" ghost düğmesi 375 px'te sarabilir —
  Fable kapısında bakılır.

### Koşu D kapsamı / yasakları

Sonnet-A: `features/legal/components/platform-metin-govdesi.tsx` (yeni), `platform-metin-modal.tsx`,
`hukuk-altbilgi.tsx`, `features/legal/messages.ts`, `routes/hukuki/metin.tsx` (yeni), `routes/router.tsx`,
`tests/legal-lazy-guard.test.ts`, `tests/h1-parite-guard.test.ts`, `tests/features/legal-altbilgi.test.tsx`,
`tests/routes/hukuki-metin.test.tsx` (yeni), `tests/routes/router-giris-sonrasi-kapi-guard.test.ts`,
`legal/README.md` (Koşu A bulgusu 5: tablodaki "Gösterim" hücresi "altbilgi bağlantısı → herkese açık
`/hukuki/*` sayfası; form içi 'Oku' modal" olur).
Sonnet-B: `features/auth/components/giris-yontemi-bolumu.tsx` (yeni), `routes/settings/hesabim/profil.tsx`,
`features/settings/messages.ts`, `tests/routes/settings-profile.test.tsx`, T16b: `routes/auth/sifre-yenile.tsx`,
`routes/auth/hukuki-onay.tsx`, `features/auth/messages.ts`, `tests/routes/sifre-yenile.test.tsx`,
`tests/routes/hukuki-onay.test.tsx`.
Yasaklar: `features/legal/metinler.ts`, `surumler.ts` (Koşu A'da yazıldı); `hukuk-onay-kutulari.tsx`
(modalı korur); `tests/features/legal-modal.test.tsx`; `components/ui/**`; `features/auth/api.ts`.

## 7. Koşu E — e2e ve belgeler

### T17 — e2e `apps/web/e2e/giris-google.spec.ts` (Sonnet-A; BU KARTTA yalnız bu spec'i koşma izni var:
`npx playwright test --config=e2e/playwright.config.ts e2e/giris-google.spec.ts` — build ve stack hazırsa;
hazır değilse koşmadan teslim eder ve `engeller`e yazar)

**Files:** Create: `apps/web/e2e/giris-google.spec.ts` (LF). Modify: `apps/web/e2e/helpers/kurulum.ts`
(CRLF; yeni yardımcı `export async function hukukiOnaylariSil(userId: string): Promise<void>` — servis
rolüyle `DELETE ${SUPABASE_URL}/rest/v1/user_legal_acceptances?user_id=eq.<id>` (`apikey` +
`Authorization: Bearer <service_role>`; `ceremonyAtiGecmiseCek` PATCH kalıbı; `destek_yazma_bekci`
servis rolünde `auth.uid()` boş → geçer); `yeniOkulKur` dönüşündeki `userId` kullanılır).

- [ ] Senaryolar (spec §6.3): (a) `/login`, `/register`, geçerli `/invite/<token>`'da `getByRole('button',
  { name: 'Google ile devam et' })` görünür; `/admin/login`'de yok; `/login`'de `getByLabel('E-posta')`
  tek eşleşme; (b) `/auth/callback#error=access_denied&error_description=x` → "Giriş tamamlanamadı" +
  "Girişe dön"; `/auth/callback?next=%2Finvite%2Fabc#error=access_denied` → "Davete dön"; (c) onay kapısı:
  `yeniOkulKur` → `hukukiOnaylariSil` → `uiGirisYap` → `/auth/hukuki-onay` (h1 "Güncel metinleri
  onaylayın") → iki kutu + "Devam et" → panel (`/`), ikinci onay ekranı YOK → çıkış → giriş → doğrudan
  panel; (d) `/hukuki/aydinlatma` ve `/hukuki/kosullar` girişsiz: h1 + "Sürüm v0.3-2026-10"; `/login`
  altbilgisindeki "Aydınlatma Metni" bağlantısı → `/hukuki/aydinlatma`; (e) Hesabım: `uiGirisYap` →
  `/settings/hesabim` → "Giriş yöntemi" → "Şifreyi değiştir" → yeni şifre → çıkış → yeni şifreyle giriş
  başarılı, eski şifre "E-posta veya şifre hatalı".
- [ ] Locator kuralı: kapsayıcıya bağlı ya da `exact: true`; çıplak `getByText` YOK; yeni `data-*`
  işareti eklenmez.

### T19a — Koşu D bulguları (6, 8): altbilgi bağlantıları yeni sekmede, açık sayfada tam akışlı gövde (Sonnet-A)

**Files:** Modify: `apps/web/src/features/legal/components/hukuk-altbilgi.tsx` (LF),
`apps/web/src/features/legal/components/platform-metin-govdesi.tsx` (LF), `apps/web/src/routes/hukuki/metin.tsx`
(LF), `apps/web/tests/features/legal-altbilgi.test.tsx` (LF), `apps/web/tests/routes/hukuki-metin.test.tsx` (LF).

- [ ] `hukuk-altbilgi.tsx`: iki `Link`e `target="_blank" rel="noopener noreferrer"` (yarım doldurulmuş
  kayıt / davet / şifre formu kaybolmasın; `aria-label` eklenmez, metin aynı). `legal-altbilgi.test.tsx`:
  iki bağlantıda `target="_blank"` ve `rel` içinde `noopener`; gezinme iddiaları kaldırılır (yeni sekme
  jsdom'da açılmaz), `href` iddiaları kalır.
- [ ] `platform-metin-govdesi.tsx`: imza `PlatformMetinGovdesi({ tur, govdeSinifi }: { tur: HukukiMetinTuru;
  govdeSinifi?: string })`; gövde `<p>` sınıfı `govdeSinifi ?? 'max-h-[60vh] overflow-y-auto
  whitespace-pre-wrap text-body text-natural-text'` (varsayılan modal davranışı AYNEN — `legal-modal.test`
  D-1 DOM şekli korunur). `routes/hukuki/metin.tsx` `govdeSinifi="whitespace-pre-wrap text-body
  text-natural-text"` geçer (iç kaydırma yok; sayfa akar). `hukuki-metin.test.tsx`: gövde `<p>`
  `max-h-[60vh]` sınıfı TAŞIMAZ; `legal-modal.test.tsx` değişmeden yeşil.
- [ ] Kanıt: `grep -c 'target="_blank"' …/hukuk-altbilgi.tsx` → 2 (taban 0); `grep -c "govdeSinifi"
  …/platform-metin-govdesi.tsx` → ≥ 2 (taban 0); `grep -c "max-h-\[60vh\]" apps/web/src/routes/hukuki/metin.tsx`
  → 0.

### T19b — Koşu D bulgusu (4): dört bayat yorum (Sonnet-B)

**Files:** Modify (YALNIZ yorum): `apps/web/src/features/legal/metinler.ts` (LF),
`apps/web/src/components/layout/auth-layout.tsx` (LF), `apps/web/src/routes/auth/login.tsx` (CRLF),
`apps/web/tests/features/legal-modal.test.tsx` (LF).

- [ ] `metinler.ts` başlık yorumu: tek statik importçu `platform-metin-govdesi.tsx`; işletmeci bloğu
  `platform-metin-govdesi.tsx` tarafından (modal ve `/hukuki/*` sayfası) gösterilir; bekçi
  `legal-lazy-guard`. `auth-layout.tsx` G61 yorumu: altbilgi artık modal açmaz, `/hukuki/*` sayfasına
  bağlanır; lazy yükleme entry bütçesi gerekçesiyle kalır. `login.tsx` `HukukAltbilgi` lazy gerekçe
  yorumu: aynı düzeltme. `legal-modal.test.tsx` başlık yorumu: lazy çağıran yalnız
  `hukuk-onay-kutulari.tsx`. Kod satırı değişmez (`git diff -U0 | kod satırı süzgeci` → 0).
- [ ] Kanıt: dört dosyada `grep -c "platform-metin-modal.tsx tarafından statik"` → 0 vb. (bölme Opus'u
  dosya dosya ölçüt yazar); `legal-lazy-guard`, `legal-modal`, `login.test` yeşil; satır sonları korunur.

### T19c — Koşu D bulgusu (7): ayar araması kaydı (Sonnet-B)

**Files:** Modify: `apps/web/src/features/settings/ayar-dizini.ts`, `apps/web/tests/features/ayar-rotalari-bekci.test.ts`
(satır sonları `git ls-files --eol` ile).

- [ ] `ayar-dizini.ts`'e "Giriş yöntemi" kaydı (`#ayar-giris-yontemi`, Profilim grubu, `ayar-guvenlik`
  kaydının kalıbıyla; anahtar sözcükler "şifre", "Google", "giriş yöntemi"); `ayar-rotalari-bekci`
  "43 kayıt" iddiası 44.
- [ ] Kanıt: `grep -c "ayar-giris-yontemi" apps/web/src/features/settings/ayar-dizini.ts` → 1 (taban 0);
  `npx vitest run tests/features/ayar-rotalari-bekci.test.ts tests/features/ayar-dizini*.test.ts` yeşil.

### T18 — `teknik-mimari.md` + kullanıcı adımları (Sonnet-B)

**Files:** Modify: `teknik-mimari.md` (LF; §19 DOKUNULMAZ — Fable yazar). Create:
`docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md` (LF).

- [ ] §5.3: "Kimse kendi kendine…" maddesinden sonra "**Google ile giriş (G108, 2026-10-14):**" paragrafı
  (üç ekran, bayrak, dönüş sayfası, `select_account`, otomatik bağlama, giriş sonrası kapı iki adım ve
  muafiyetler, `/auth/sifre-yenile` koşulu ve işareti, Hesabım giriş yöntemi); §5.3'teki G61 paragrafında
  "modal + altbilgi tüm auth ekranlarında (AuthLayout contentinfo + login güven şeridi altı, lazy)" →
  "altbilgi `/hukuki/aydinlatma` ve `/hukuki/kosullar` sayfalarına yeni sekmede bağlantı (G108); modal
  yalnız form içi 'Oku'" (Koşu D bulgusu 1); §5.4'e bir cümle (destek oturumunda hukuki onay adımı muaf);
  §6.3 iki "37 ad" → "38 ad" (+ "hesap düzeyi `hukuki_onay_ver`"); §7.2u'ya "G108" alt paragrafı
  (`kanal` `oturum`, RPC, tavan, aal2, `handle_new_user` `name`) VE §7.2u "Metinler" maddesinde "yalnız
  `platform-metin-modal.tsx` statik import eder" → "yalnız `platform-metin-govdesi.tsx` (modal ve
  `/hukuki/*` sayfası tüketir)", "Yeniden-kabul kapısı … BU sürümde YOK" → "G108 `GirisSonrasiKapi` adım 2
  ile GELDİ" (Koşu D bulgusu 1); §8.3 satır
  → "| Google ile giriş | **AÇIK (G108, 2026-10-14; istemci bayrağı `VITE_GOOGLE_GIRIS`) — Apple /
  Facebook kapalı** | 🔒 dev + prod panelde sağlayıcı; dev/prod ayrı OAuth istemcisi; checklist |";
  §8.8'e Sentry fragment temizliği cümlesi; §11.1 tabloya yeni satırlar (39 dönüş sayfası
  `/auth/callback`, 39a şifre yenileme `/auth/sifre-yenile`, 39b hukuki onay `/auth/hukuki-onay`, 39c
  açık hukuki sayfalar `/hukuki/*`, 39d Hesabım giriş yöntemi bölümü); §16'ya Google aktarımı maddesi
  VE §16 Yardım Merkezi maddesindeki "platform aydınlatma metni `v0.2-2026-09`" anışı → `v0.3-2026-10`
  (G108) (Koşu A bulgusu 4; `grep -c "v0.2-2026-09" teknik-mimari.md` §19 dışı → 0). Satır numarasız
  atıf.
- [ ] Checklist: spec §8'in adım adım hâli (Google Cloud, iki OAuth istemcisi, Supabase paneli dev/prod,
  GitHub Variable, yayın, marka doğrulaması, 15 maddelik duman) + K-G108-7 notu.
- [ ] Kanıt: `npx vitest run tests/satir-atif-bekcisi.test.ts` yeşil (belge modu dahil); `grep -c "G108"
  teknik-mimari.md` → ≥ 7; `grep -c "37 ad" teknik-mimari.md` → 0 (taban 2; belge metni ölçülür).

### Koşu E kabul ölçütleri

1. Opus kapısı: `tsc` 0; tam vitest yeşil; `satir-atif-bekcisi` yeşil; e2e Fable kapısında TÜM spec'ler
   (32) yeşil (sıra `db reset` → `test db` → `npm run build` (bayrak `.env`'de `VITE_GOOGLE_GIRIS=1`) →
   e2e).
2. `teknik-mimari.md` §19'a dokunulmadı (`git diff -- teknik-mimari.md` §19 satırlarını içermez).
3. `git status` yalnız Koşu E dosyaları; `git diff --check` temiz.

### Koşu E sonuç kaydı (2026-10-14)

- Koşu `wf_87993aa8-09b` (dosya yoluyla): **kabul, tur 0**; 4 ajan, ≈ 1,74 M token, 512 araç çağrısı,
  ≈ 70 dk. **Devir yok.** Kapsam 15 yol (13 değişen + 2 yeni) sahiplikle birebir.
- Opus kapısı: tsc 0; tam vitest **497 dosya / 9 317 test** (+0 dosya / +4 test: `hukuki-metin` 14 → 17;
  `e2e-import-zinciri-bekcisi` K1 spec başına bir `it` üretir, 31 → 32); 19 hedefli bekçi dosyası / 421
  test; ESLint 13 dosyada temiz; satir-atif üç mod 0; §19 HEAD ile birebir (15 hunk, hiçbiri 8166–8396
  aralığında); T19b kod satırı süzgeci 0; satır sonları tabanla aynı; `git diff --check` temiz. Fable
  kapısı: bayraklı build, lint 0, bütçe 248,67 KB, başlıklar (aşağıdaki commit).
- e2e `giris-google.spec.ts`: Sonnet-A üç koşu; son koşuda (a)(b)(c)(e) yeşil, (d) yalnız
  `target="_blank"` iddiasında kırmızı — önizlemenin `dist/`'i T19a'dan ÖNCE build edilmişti (ortam;
  Opus doğruladı: chunk'ta `_blank` yok). (d)'nin tam kanıtı Fable kapısındaki bayraklı build + 32 spec
  koşusunda. (c) servis rolüyle gerçek satırlı REST DELETE'i de kanıtladı. Gözlem (kapsam dışı, G108
  öncesi ürün davranışı): korumalı sayfadan çıkış + yeniden giriş kullanıcıyı `state.from` ile çıktığı
  sayfaya döndürür — (e) buna göre ölçüldü (kullanıcı menüsü görünür + URL `/login` değil).
- Kart düzeltmeleri (Fable kartı + Opus bölme notları): (1) `YeniOkul` `userId` taşımaz → `girisYap`;
  (2) `v0.2-2026-09` "§19 dışı → 0" ölçütü yanlıştı → yalnız §16 anışı (toplam 4 → 3; §7.2ad tarihçe +
  §19 kalır); (3) Fable'ın "altbilgi `/login`'de iki yerde" düzeltmesi de yanlıştı — `/login`
  `AuthSplitLayout` altında, altbilgi TEK kez `<main>` içinde (contentinfo değil) → `getByRole('main')`
  kapsayıcısı; (4) `fragment` tabanı 0 değil 1 (§9 "Fragment"; ölçüm büyük/küçük harfe duyarsız
  yapılmalıydı) → §8.8 bölüm-kapsamlı ölçüt; (5) `v0.3-2026-10` §19 dışı tabanı 1; (6) §7.2u
  "`service_role` grant'i yok" cümlesi ölçümle düzeltildi (servis rolüyle REST DELETE 204;
  `hukukiOnaylariSil` bu hakka dayanır); (7) §16 Google veri yönü spec §5.4 metnine göre; (8) T19c
  açıklaması `S.girisYontemi.aciklama` (yeni gömülü metin yok); (9) `personelDavetiOlustur` yardımcısı
  (`manage-staff` `invite`) kurulum.ts'e eklendi — davet UI'sız kuruluyor.
- Fable bulguları (2, düşük): (1) kartta 9 316 beklenen vitest sayısı gerçekte 9 317 (yeni e2e spec
  K1'e +1 getirir — bundan sonraki kartlarda "yeni spec = +1" hesaba katılır) → bu kayıt; (2) checklist
  1.4 "Publishing status → Publish app (In production)" adımı spec §8'de yoktu, Google davranışı gereği
  doğru → spec §8 1. adıma eklendi, kullanıcıya 🔒 adımlarla bildirilir. Spec §7'deki checklist adı
  `2026-10-13` → `2026-10-14` düzeltildi (Opus notu 12).
- Ret dışı Sonnet bulguları (4) → **Koşu E1** (aşağıda): (orta) `teknik-mimari.md` §7.2u "Yazma yalnız
  `handle_new_user`" başlığı — `hukuki_onay_ver` de yazar; (düşük) §16 G61 maddesi bayat ("taslak
  v0.1-2026-09", "işletmeci kimliği modalda"); (düşük) checklist duman (2) "Okul kur" → "Okulunu Kur",
  (4) "Çıkış yapıp giriş yap" → "Çıkış yapıp doğru hesapla gir"; (düşük) `giris-google.spec.ts` (c)
  "çift tıklama" yorumu ölçülmeyen özelliği anlatıyor. Sonnet-B notu: §7.2u G61 DDL bloğu iki değerli
  CHECK'i ve "9 bölüm"ü G61 günü hâliyle gösterir, G108 maddesi güncel durumu söyler — tarihçe,
  değiştirilmez.

### Koşu E kapsamı / yasakları

Sonnet-A: `apps/web/e2e/giris-google.spec.ts` (yeni), `apps/web/e2e/helpers/kurulum.ts`, T19a:
`features/legal/components/hukuk-altbilgi.tsx`, `platform-metin-govdesi.tsx`, `routes/hukuki/metin.tsx`,
`tests/features/legal-altbilgi.test.tsx`, `tests/routes/hukuki-metin.test.tsx`.
Sonnet-B: `teknik-mimari.md`, `docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md` (yeni),
T19b: `features/legal/metinler.ts`, `components/layout/auth-layout.tsx`, `routes/auth/login.tsx`,
`tests/features/legal-modal.test.tsx` (yalnız yorum), T19c: `features/settings/ayar-dizini.ts`,
`tests/features/ayar-rotalari-bekci.test.ts`.
Yasaklar: diğer e2e spec'leri; `playwright.config.ts`; §19; CLAUDE.md; `legal/README.md` (Koşu A ve
D'de yazıldı); T19b dosyalarında kod satırı değişikliği.

### Koşu E1 — Koşu E'nin ret dışı bulguları (mini koşu; yalnız belge + yorum)

Tabanlar (Fable, 2026-10-14, Koşu E commit'i sonrası): `teknik-mimari.md` (LF) "Yazma yalnız
`handle_new_user`" 1 (§7.2u madde başlığı) · "taslak v0.1-2026-09" 2 (§16 satırı + §19 satırı; §19 KALIR)
· "işletmeci kimliği modalda" 1 (§16, aynı madde); checklist (LF) `"Okul kur"` 1 · `"Çıkış yapıp giriş
yap"` 1; `apps/web/e2e/giris-google.spec.ts` (LF) "çift tıklama" 1 (yalnız yorum satırı).

- [ ] **T20 (Sonnet-B)** `teknik-mimari.md`: §7.2u madde başlığı "**Yazma yalnız `handle_new_user` (DEFINER,
  `set search_path = public`):**" → iki yazma yolu: `handle_new_user` (register / invite meta verisi;
  maddenin kuralları ona ait, aynen kalır) ve G108'den beri `hukuki_onay_ver` (kanal `oturum`; bölümün
  G108 maddesi). §16 G61 maddesi: "(taslak v0.1-2026-09, hukukçu U1 🔒)" → güncel sürüm `v0.3-2026-10`
  (G108; `features/legal/surumler.ts`), "işletmeci kimliği modalda canlı sabitten" → "ortak gövdede
  (`platform-metin-govdesi.tsx`: modal ve `/hukuki/*` sayfası) canlı sabitten". §19'a dokunulmaz;
  satır numarasız atıf; "38 ad" (2) ve "v0.2-2026-09" (3) sayımları değişmez.
  Checklist `docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md`: duman (2) "Okul
  kur" → "Okulunu Kur" (`AUTH_METIN.noOrganization.okulKur`), (4) "Çıkış yapıp giriş yap" → "Çıkış yapıp
  doğru hesapla gir" (`AUTH_METIN.invite.cikisVeGiris`); 15 madde ve `- (N) ` biçimi aynen.
- [ ] **T21 (Sonnet-A)** `apps/web/e2e/giris-google.spec.ts`: (c) senaryosundaki "TEK basış: çift tıklama
  ikinci bir onay çağrısı üretmemeli." yorumu → ölçülen davranış: "TEK basış yeter: onaydan sonra kapı
  kullanıcıyı onay sayfasına geri göndermez (duman (9), `GirisSonrasiKapi` `resetQueries` sözleşmesi)".
  Kod satırı ve test başlığı değişmez; spec KOŞULMAZ (yorum değişikliği; tam e2e Fable kapısında).
- Kabul: `grep -c 'Yazma yalnız \`handle_new_user\`' teknik-mimari.md` → 0 (taban 1) ve `grep -c
  'hukuki_onay_ver' teknik-mimari.md` ≥ 3 (taban: ölçülür); "taslak v0.1-2026-09" → 1 (§19); "işletmeci
  kimliği modalda" → 0; checklist iki eski etiket → 0, iki yeni etiket → 1'er; spec "çift tıklama" → 0,
  kod satırı süzgeci 0; `git status` yalnız 3 dosya; `git diff --check` temiz; LF korunur;
  `npx vitest run tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts
  tests/e2e-fikstur-deseni.test.ts tests/e2e-import-zinciri-bekcisi.test.ts` yeşil; tsc 0.
- Kapsam: `teknik-mimari.md`, `docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md`
  (Sonnet-B); `apps/web/e2e/giris-google.spec.ts` (Sonnet-A). Yasaklar: §19; başka dosya; Playwright,
  build, db komutları.

### Koşu E1 sonuç kaydı (2026-10-14)

- Koşu `wf_750d53e5-ae6` (dosya yoluyla): **kabul, tur 0**; 4 ajan, ≈ 0,62 M token, 167 araç çağrısı,
  ≈ 22 dk. Devir yok, bulgu yok, Fable bulgusu yok. Diff tam 3 dosya / 7 satır (`teknik-mimari.md` 3/3,
  checklist 2/2, spec 2/1); §19 HEAD ile bayt bayt aynı; T19 kod satırı süzgeci 0; tsc 0; 4 bekçi dosyası /
  158 test yeşil; satir-atif üç mod 0. Fable: lint 0, tsc 0 (build gerekmedi — yalnız belge + yorum).
  Commit `docs(g108): Koşu E1 …` (aşağıdaki §8 kayıtları).

## 8. Fable kapısı ve kapanış

- Her koşudan sonra Fable: `npm run build` + `npm run lint` + commit (Conventional Commits, Türkçe,
  trailer); devirler kullanıcıya raporlanır; `fableBulgulari` okunur.
- Koşu E sonrası tam kapı: build / lint / tsc / vitest / `check-bundle-budget` (≤ 260 KB; taban 245,66) /
  `check-security-headers` / `db reset` + `test db` (145 dosya) / deno check / e2e 32 spec / 375 px ve
  768 px görsel tur (login, register, invite, callback hata, sifre-yenile, hukuki-onay, hukuki/aydinlatma,
  Hesabım giriş yöntemi; açık + koyu; Geri tuşu).
- Kapanış: `docs/audit/108-google-ile-giris.md`, `teknik-mimari.md` §19 satırı, hafıza
  (`g108-google-ile-giris` + MEMORY.md), `dev` yerel; push kullanıcı kararıyla; 🔒 checklist kullanıcıda.
- Koşu sonuç kayıtları (koşu kimliği, tur, devir, ajan/token/süre, kapı sayıları) bu bölümün altına
  koşu koşu eklenir.

## 9. Kapanış sonrası — Koşu E2 (CI tavanı) ve Koşu E3 (E2'nin Fable bulguları)

### Koşu E2 sonuç kaydı (2026-10-14)

- Bağlam: yayın PR #137 (dev→main; 17:53 TSİ birleşti, merge `9701f0d5`; deploy `38584550302` yeşil;
  `VITE_GOOGLE_GIRIS=1` ayarlı) öncesinde iki `ci` koşusu (`38578503313` push / `38578513754`
  pull_request) TÜM adımlar yeşilken `timeout-minutes: 30` tavanında pgTAP PASS'ten hemen sonra iptal
  oldu (E2E tetikleme adımı atlandı): vitest 9 317 test 2 çekirdekli runner'da 1 509 sn, pgTAP 159 sn,
  toplam ≈ 30,5 dk; 2026-10-13 koşusu 30 dk'ya tam sığmıştı. Tavan harcama değildir (fatura gerçek süre).
- Koşu `wf_7c9d4aa5-98e` (tek kart, Sonnet-A): **kabul tur 0**, devir 0; 3 ajan, ≈ 0,44 M token, 20 dk.
  `.github/workflows/saas-ci.yml` `timeout-minutes` 30 → 45 + beş satırlık G108 gerekçe yorumu; deploy 15 /
  e2e 25 / trial-emails 5 tavanları aynen. Fable kapısı: lint 0 · build ✓ · bekçi 114/114 · `i/lf w/crlf` ·
  `git diff --check` temiz. Commit `57102634` (yerel `dev`, push yok — toplu push politikası).
- Dört Fable bulgusu (ret dışı) → Koşu E3: (orta) `teknik-mimari.md` §12.1 maddesi hâlâ
  `timeout-minutes: 30` / "~20-24 dk" diyor — plan kapsam kusuru: değişen değeri ANAN canlı belge kapsama
  alınmamıştı (kart-yazim-olcumleri 3. ders); (düşük) bekçi belge modu yalnız `.md` dosyalarını tarar,
  `.github/workflows/*.yml` yorumları ölçülmüyor — CLAUDE.md G107-2 "`.github/` canlı belge" kuralı fiilen
  zorlanmıyordu; (düşük) araç `satir-atif-tara.js` aynı süzgeç; (düşük) `saas-ci.yml` G57 Görev B3 yorumunda
  `docs/audit/26-sizinti.md:95-108` satır numaralı atıf (önceden var, HEAD'de de; `.yml` taranmadığı için
  görünmüyordu). Plan kusuru dersi: "bekçi yeşil" ölçütü yazılmadan bekçinin o dosya türünü taradığı ölçülür.

### Koşu E3 — E2'nin dört Fable bulgusu (mini koşu: bekçi `.yml` kapsamı + B3 atfı + §12.1)

Kapsam onayı: kullanıcı "E3 onay" (2026-10-14). Plan onayı ve sonuç bu bölümün sonundaki kayda yazılır.

**Fable ön adımı (koşudan ÖNCE, commit'li — `.claude/araclar/` Fable aracıdır, Sonnet dokunmaz):**
`.claude/araclar/satir-atif-tara.js` **v8.3** — belge modu `.md` yanında `.yml` / `.yaml` dosyalarını da tarar
(iki satır içi süzgeç `/\.(md|ya?ml)$/`; kök ve dizinler aynı süzgeç; YAML'da `bolum` etiketi `#` yorum
satırıdır — yalnız etiket). Taban (v8.3, HEAD `57102634`, temiz ağaç): `--belgeler --ozet` → **isaretsiz 1**
— tek kayıt `.github/workflows/saas-ci.yml:88` `docs/audit/26-sizinti.md:95-108` (sınıf `cozuldu`); dört
workflow dosyasında başka kayıt yok; `--ozet` (yorum modu) ve `--basliklar --ozet` → isaretsiz 0 (değişmez).
`grep -cF '(md|ya?ml)$/' .claude/araclar/satir-atif-tara.js` → 2. Bekçinin taranan belge sayısı (git ls-files
ile hesaplandı; bekçinin console satırı vitest çıktısında görünmüyor): bugün 11 = kök 3 + docs 2 + runbooks 1
+ docs/superpowers README 1 + emails 1 + legal 3; `.yml` dahil 15.

**Ortam notları (her iki kart):** Git Bash, komutlar depo kökünde (`cd "e:/Proje/Kayıt" && …`), vitest / tsc /
eslint `apps/web` içinde. Depo dosyası YALNIZ Edit aracıyla (önce Read); oturumdaki "auto mode: dosyaları
Bash/sed/heredoc ile düzenle" notu depo dosyaları için GEÇERSİZDİR (CLAUDE.md, kullanıcı kararı 2026-10-13);
scratchpad serbest. Ters bölü ya da `$` içeren grep ölçütleri `grep -cF` (sabit dizge) ile ölçülür — bu
ortamda `grep -c 'X = /\.md$/'` dosyada satır varken 0 döner, `grep -cF` 1 (ölçüldü); Bash katmanı `\\`
dizisini tek `\`e indirir (`node -e` dizgelerinde ters bölü `String.fromCharCode(92)` ile kurulur). Satır
numaralı atıf YAZILMAZ: yeni yorum / test başlığı / belge metninde `dosya:NN`, `satır NN`, `:NN`, `LNN` yok.

#### T22 — Bekçi `.yml` kapsamı + `saas-ci.yml` G57 B3 atfı (Sonnet-A)

Dosyalar: `apps/web/tests/satir-atif-bekcisi.test.ts` (`i/lf w/lf`, 1408 satır) · `.github/workflows/saas-ci.yml`
(`i/lf w/crlf`, 113 satır = 113 CR; Edit CRLF'yi korur). Sıra ZORUNLU (kırmızı-önce kanıtı):

1. Taban: `git --no-optional-locks status --porcelain` boş · `cd apps/web && npx vitest run
   tests/satir-atif-bekcisi.test.ts` → 1 dosya, 114/114.
2. Bekçi düzenlemeleri (Edit, önce Read; yeni `it` YOK, test sayısı 114 kalır):
   a. `const BELGE_UZANTISI = /\.md$/;` → `const BELGE_UZANTISI = /\.(md|ya?ml)$/;` (aracın iki satır içi
      süzgeciyle KARAKTER KARAKTER aynı literal).
   b. Başlık yorumu: "depo kökündeki `.md` dosyaları ile `docs`, `legal`, `emails` ve `.github` altındaki `.md`
      dosyaları taranır (`TARAMA_BELGE_DIZINLERI`)" → "depo kökündeki ve `docs`, `legal`, `emails`, `.github`
      altındaki `.md`, `.yml` ve `.yaml` dosyaları taranır (`TARAMA_BELGE_DIZINLERI`, `BELGE_UZANTISI`;
      G108-E3, 2026-10-14 — `.github/workflows/*.yml` canlı belgedir, YAML'da da her satır yorum sayılır ve
      `#` ile başlayan yorum satırı bölüm etiketi olur)". Aynı yorumdaki "`.md` süzgeci" → "`.md` / `.yml` /
      `.yaml` süzgeci (`BELGE_UZANTISI`)"; belge modu sabitleri yorumundaki ".md süzgeci" → ".md / .yml / .yaml
      süzgeci".
   c. JSDoc `belgeAtiflariBul`: "`.md` olmayan ya da tarihli gruba" → "`.md` / `.yml` / `.yaml` olmayan ya da
      tarihli gruba". JSDoc `belgeKaynaklariniBul`: "depo kökünün DOĞRUDAN `.md` dosyaları ile
      `TARAMA_BELGE_DIZINLERI` altındaki `.md` dosyaları" → "depo kökünün DOĞRUDAN dosyaları ile
      `TARAMA_BELGE_DIZINLERI` altındaki dosyalardan `BELGE_UZANTISI` (`.md`, `.yml`, `.yaml`) süzgecinden
      geçenler".
   d. Kör-tarama sigortası testi (başlığı 'belge taraması en az on belge görüyor; ana mimari belgesi ve
      restore runbook dahil, tarihli grup dosyası yok (kör-tarama sigortası)'): başlık → 'belge taraması en az
      on beş belge görüyor; ana mimari belgesi, restore runbook ve CI workflow dosyası dahil, tarihli grup
      dosyası yok (kör-tarama sigortası)'; gövdede `toBeGreaterThanOrEqual(10)` → `toBeGreaterThanOrEqual(15)`
      ve restore satırının hemen altına `expect(dosyalar).toContain('.github/workflows/saas-ci.yml');`.
   e. Öz-test 'Markdown olmayan dosya belge modunda taranmaz': başlık → 'Markdown ya da YAML olmayan dosya
      belge modunda taranmaz; yml ve yaml dosyaları taranır'; gövde: mevcut `.ts` → 0 satırı aynen, altına
      `expect(sayBelge(atif('foo', 'ts', '12'), '.github/workflows/sahte.yml')).toBe(1);` ve
      `expect(sayBelge(atif('foo', 'ts', '12'), 'docs/sahte.yaml')).toBe(1);`.
3. Bekçiyi koş → BEKLENEN KIRMIZI (kanıt): yalnız 'işaretsiz satır numaralı belge atfı sayısı ESIK_BELGE
   değerini aşmaz' düşer (113 passed / 1 failed); iletide TEK kayıt `.github/workflows/saas-ci.yml:88 |
   docs/audit/26-sizinti.md:95-108`. Çıktı özeti rapora.
4. `saas-ci.yml` TEK Edit (girinti 6 boşluk, `#` yorum; old_string tam iki satır, new_string tam üç satır):
   eski
   `      # G57 Görev B3 (docs/audit/26-sizinti.md:95-108) — DSN AÇIKKEN Sentry SDK ölü-kod`
   `      # elemesinden kurtulur; bütçe boşluğu 0.16 KB'ye iner. Bu ölçüm CI'da yoktu.`
   yeni
   `      # G57 Görev B3 (docs/audit/26-sizinti.md §2 "Kapanış sayıları", "(Opus S4 düzeltmesi)"`
   `      # paragrafı) — DSN AÇIKKEN Sentry SDK ölü-kod elemesinden kurtulur; bütçe boşluğu`
   `      # 0.16 KB'ye iner. Bu ölçüm CI'da yoktu.`
   Hemen altındaki `      # Değer SAHTE/GENEL biçimdir (gizli anahtar DEĞİL); yalnız Vite sabitini dolu yapar.`
   ve diğer her satır aynen. Dosya 113 → 114 satır, CR 114 (`tr -cd '\r' < dosya | wc -c`; awk ile ÖLÇME).
5. Bekçi → 114/114 yeşil. `cd apps/web && npx tsc --noEmit` → 0 hata. `npx eslint
   tests/satir-atif-bekcisi.test.ts` → 0.
6. Araç paritesi (depo kökünde): `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` → isaretsiz 0
   (taban 1); `--ozet` → isaretsiz 0; `--basliklar --ozet` → isaretsiz 0.

T22 kabul (hepsi `grep -cF`, bekçi = `apps/web/tests/satir-atif-bekcisi.test.ts`, yml = `.github/workflows/saas-ci.yml`):
`(md|ya?ml)$/` bekçi → 1 (taban 0) · `/\.md$/;` bekçi → 0 (taban 1) · `toBeGreaterThanOrEqual(15)` → 1 (taban 0) ·
`toBeGreaterThanOrEqual(10)` → 1 (taban 2) · `toContain('.github/workflows/saas-ci.yml')` → 2 (taban 1; çözüm
indeksi testi zaten taşıyor) · `CI workflow dosyası dahil` → 1 (taban 0) · `Markdown olmayan dosya belge modunda
taranmaz` → 0 (taban 1) · `sahte.yml` → 1 ve `sahte.yaml` → 1 (taban 0 / 0) · `G108-E3` bekçi → ≥ 1 (taban 0) ·
`26-sizinti.md:95-108` yml → 0 (taban 1) · `26-sizinti.md §2 "Kapanış sayıları", "(Opus S4 düzeltmesi)"` yml → 1
(taban 0) · `timeout-minutes: 45` yml → 1 (değişmez) · yml `git ls-files --eol` → `i/lf w/crlf`, `wc -l` 114 =
CR 114, `git diff --numstat` yml → 3 eklenen / 2 silinen, `git diff --check` temiz · bekçi 114/114 + adım 3
kırmızı-önce kanıtı · tsc 0 · eslint 0 · araç üç mod isaretsiz 0.

#### T23 — `teknik-mimari.md` §12.1 `timeout-minutes` maddesi (Sonnet-B)

Dosya: `teknik-mimari.md` (`i/lf w/lf`). TEK Edit, §12.1 (`### 12.1 \`saas-ci.yml\` (REVİZYON 2026-08-02 — gerçek
dosya bağlayıcıdır)` başlığı altındaki `timeout-minutes` maddesi; başka bölüme, özellikle §19 Karar Kaydı'na
DOKUNULMAZ — §19 satırını Fable koşudan sonra yazar). old_string tam ALTI satır: "- `timeout-minutes: 30`
(REVİZYON 2026-08-21 — dosyadaki gerçek değer; eski "15" artık" ile başlar, "  `concurrency: ci-${{ github.ref }}`
+ `cancel-in-progress`." ile biter (arada "YANLIŞ. Gerekçe dosyanın kendi yorumunda: …", "adımında iptal oldu — ürün
kapıları […]", "~13 dk, pgTAP […] ~7-11 dk", "daha gerektiriyor, toplam ~20-24 dk; 30 dk tavan … emniyet payıdır) ·"
satırları). new_string tam DOKUZ satır, BİREBİR:

- `timeout-minutes: 45` (REVİZYON 2026-10-14, G108-E2 — dosyadaki gerçek değer; eski "30" artık
  YANLIŞ. Gerekçe dosyanın kendi G108 yorumunda: PR #137'nin iki `ci` koşusu (38578503313 /
  38578513754) TÜM adımlar yeşilken 30 dk tavanında pgTAP PASS'ten hemen sonra iptal oldu —
  vitest 9 317 test 2 çekirdekli runner'da 1 509 sn, pgTAP 159 sn, toplam ≈ 30,5 dk; 2026-10-13
  koşusu 30 dk'ya tam sığmıştı. Tavan test sayısıyla büyür; CI'da vitest süresini kısaltma
  (parçalama / havuz) ayrı iştir. Önceki revizyon 2026-08-21 "15" → "30": G29'un PR #97 koşusu
  15 dk sınırında pgTAP adımında iptal olmuştu; ürün kapıları ~13 dk + pgTAP ~7-11 dk, toplam
  ~20-24 dk ölçülmüştü. Tavan tüketim değil emniyet payıdır — fatura gerçek süreye göredir) ·
  `concurrency: ci-${{ github.ref }}` + `cancel-in-progress`.

T23 kabul (`grep -cF`, dosya `teknik-mimari.md`): `timeout-minutes: 45` → 1 (taban 0) · `timeout-minutes: 30` → 0
(taban 1) · `timeout-minutes` → 2 (taban 2; ikincisi §12.3) · `G108-E2` → 1 (taban 0) · `38578503313` → 1 (taban 0) ·
`20-24 dk` → 1 (taban 1) · `emniyet payıdır` → 1 (taban 1) · `PR #97` → 1 (taban 1) · `git diff --numstat` → 9 eklenen /
6 silinen, `git diff -U0 -- teknik-mimari.md | grep -c '^@@'` → 1 (tek hunk) · `git ls-files --eol` → `i/lf w/lf`,
`git diff --check` temiz · araç tek dosya: scratchpad'e `teknik-mimari.md` satırını içeren liste dosyası yaz,
`node .claude/araclar/satir-atif-tara.js --belgeler --dosyalar <liste> --ozet` → isaretsiz 0, tarihli 31, toplam 95
(taban aynı; yeni metinde atıf yok, §19 dokunulmadı).

#### Fable (koşudan SONRA)

CLAUDE.md G107 maddesine "`.github/` altındaki `*.yml` dosyaları da belge modunda taranır (G108-E3)" notu ·
`teknik-mimari.md` §19'a 2026-10-14 G108-E2 + E3 satırı · rapor 108 §3'e E2 ve E3 satırları, §5'e ders, §7'ye CI
tavanı notu · hafıza (`g108-google-ile-giris`, `surum-g108-pr137`, `g107-satir-numarali-atiflar-supurme`) ·
`npm run lint` + `npm run build` + commit (yerel `dev`, push yok) · bu bölüme Koşu E3 sonuç kaydı.

#### Koşu E3 kapsamı / yasakları

Kapsam: `apps/web/tests/satir-atif-bekcisi.test.ts` ve `.github/workflows/saas-ci.yml` (Sonnet-A) · `teknik-mimari.md`
(Sonnet-B). Yasaklar: `.claude/` altı (araç dahil — Fable'ın, commit'li), `CLAUDE.md`, `docs/` (plan, rapor), diğer
workflow dosyaları, `teknik-mimari.md`'de §12.1 maddesi dışındaki her yer (§19 dahil); bekçide `ESIK` /
`ESIK_BASLIK` / `ESIK_BELGE`, `TARAMA_*` / `COZUM_*` listeleri, desen literalleri (ATIF, TAKMA, DAMGA, DOSYASIZ,
BOLUNMUS_*, NOKTA_*, SATIR_BAS, YORUM_ONEKI, BASLIK), `atiflariBul` gövdesi, yeni `it`; `saas-ci.yml`'de B3 yorumunun
iki satırı dışında her şey; satır numaralı atıf; commit / push; `npm run build`; Playwright; supabase / docker;
yeni paket; `.env`.

Bölme notları (Opus'a): iki kart, dosyalar ayrık, paralel koşabilir; T22'de adım sırası (kırmızı-önce) kabul
ölçütüdür; T22'nin son bekçi koşusu Sonnet-B'nin düzenlediği `teknik-mimari.md`'yi de tarar — T23 metninde atıf
yok, geçici kırmızı görülürse yeniden koşulur; grep ölçütleri `-F` ile; `taranan` sayısı git ls-files
hesabıdır (console satırı görünmez); denetimde `git diff --name-only` tam üç yol.

### Koşu E3 sonuç kaydı (2026-10-14)

- Plan onayı: AskUserQuestion "Onayla, Koşu E3'ü başlat". Koşu `wf_a600ead3-396`: **kabul tur 0**, devir 0; 4 ajan,
  ≈ 0,78 M token, 180 araç çağrısı, ≈ 41 dk. Kod `96be7f71` (üç dosya: bekçi 16/11, `saas-ci.yml` 3/2, `teknik-mimari.md`
  8/5). Opus bölme notları: T23 numstat ölçütü 9/6 → 8/5 (yeni bloğun son satırı eskiyle aynı → bağlam; kart düzeltildi,
  Sonnet-B karşıladı); taban ölçümleri planla aynı; kartlara ek yedi grep + `it(` sayımı (T22), `38578513754` / `PR #137` /
  `wc -l` 8528 (T23); kör-tarama eşiği 15 = bugünkü belge sayısı (marj 0, plan kararı); rapor 26'da "(Opus S4 düzeltmesi)"
  etiketi §2 ve §7'de — `§2 "Kapanış sayıları"` niteleyicisi ayırır; workflow dosyalarını yalnız bu bekçi okur;
  `audit-katalog-dokuman-paritesi` yalnız §7.2c'yi dilimler.
- Denetim: tüm ölçütler kabul değerinde; kırmızı-önce scratchpad kopyasında yeniden üretildi (1 failed / 113 passed, tek
  kayıt); satır sonları ve metin birebirliği doğrulandı; yasaklar korundu. **Fable bulgusu 1 (düşük):** T23 numstat ölçütü
  — plan kusuru, bu kayıtla düzeltildi: doğru ölçüt 8 eklenen / 5 silinen.
- Fable kapısı: bekçi 114/114 · tsc 0 · lint 0 · build ✓ · araç `--belgeler` / `--ozet` / `--basliklar` işaretsiz 0 ·
  `git diff --check` temiz.
- Ortam notu düzeltmesi: "`grep -c 'X = /\.md$/'` 0 döner" gözlemi doğru, gerekçesi yanlıştı — ortam değil BRE anlamı
  (ters bölü + nokta = nokta; metindeki ters bölüyü aramaz); `grep -cF` ölçütü doğru kalır. Bash aracı katmanının çift ters
  bölüyü teke indirdiği ayrıca ölçüldü (heredoc, `echo`, `node -e`; `"A\\B".length` → 2).
- Kapanış (Fable): CLAUDE.md G107 maddesine `.yml` notu, teknik-mimari §19 satırı, rapor 108 §3 / §5 / §7 / §9, hafıza;
  docs commit'i. Push yok.
