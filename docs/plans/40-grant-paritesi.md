# G40 — Grant Paritesi Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `public` şemasındaki Data API ayrıcalıklarını hedef modele çekmek (anon: 3 istisna + `role_can`; authenticated: yalnız SELECT + 11 kalemlik yazma izin listesi; yeni tablo/sequence "kimse erişemez" doğar), bunu `aclexplode` tabanlı kalıcı bekçiyle kilitlemek, 31 kırmızı pgTAP dosyasını gerçek modele göre yeşile çevirmek, CLI'yı 2.116.0'a pinlemek ve hosted `anaokulu-dev` provasıyla canlıya hazırlamak.

**Architecture:** Tek migration (`20260828260000_g40_grant_paritesi.sql`): Katman A `alter default privileges for role postgres` (tablo+sequence; fonksiyon ayağı bilinçli no-op) + Katman B şema-genel `revoke … on all tables/sequences/routines` + kapalı istisna grant'ları (sıra: önce revoke, sonra kolon grant'ı). Yeni bekçi `95_g40_grant_paritesi.sql` NULL-güvenli `coalesce(acl, acldefault(…))` + `aclexplode` küme-eşitliği. Kırılan 22 assert test-içi `grant` kalıbıyla (RLS/trigger semantiği korunur) ya da `'42501'` beklentisiyle düzeltilir. CI/yerel `npx -y supabase@2.116.0`. Doğrulama: el dumanları + ACL sayım prob'ları + Katman A hassasiyet kanıtı; hosted-dev iki aşamalı push + sahiplik prob'u (🔒 kullanıcı ön koşulları).

**Tech Stack:** Supabase (Postgres 17 / pgTAP 1.3.3 / CLI 2.116.0) · GitHub Actions · React (yalnız duman) · Playwright (duman).

**Spec:** docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md (d1174b02; §2 hedef model, §3 migration, §4 test, §5 araç zinciri, §6 doküman, §7 prova, §9 kabul)

## Global Constraints

- **Migration damgası:** `supabase/migrations/20260828260000_g40_grant_paritesi.sql` (dizin ucu
  `20260828250000`). Başta rollback yorumu; tek transaction (Supabase migration'ları zaten tek
  transaction'da koşar — ek `begin` YAZILMAZ). Damga G31'in (`20260826100000:499`)
  `create_organization_with_setup` anon grant'ından sonra koştuğu için son söz G40'ındır.
- **Katman A (AYNEN, sırayla):** `alter default privileges for role postgres in schema public
  revoke select, insert, update, delete, truncate, references, trigger, maintain on tables from
  anon, authenticated;` · `… revoke usage, select, update on sequences from anon, authenticated;`
  · `… revoke execute on functions from anon, authenticated;` · `… revoke execute on functions
  from public;` — yalnız `for role postgres`; `service_role` DIŞARIDA. Fonksiyon ifadeleri fiilen
  no-op (hard-wired `acldefault('f')` PUBLIC EXECUTE); yorumda yazılır.
- **Katman B şema-genel formlar (katalog döngüsü YOK):** `revoke all privileges on all tables in
  schema public from anon;` · `revoke all privileges on all sequences in schema public from
  anon;` · `revoke all privileges on all routines in schema public from anon, public;` · `revoke
  insert, update, delete, truncate, references, trigger, maintain on all tables in schema public
  from authenticated;` (SELECT'e DOKUNULMAZ) · `revoke usage, select, update on all sequences in
  schema public from authenticated;` · `revoke select on public.mfa_recovery_codes,
  public.purge_queue from authenticated;` · authenticated fonksiyon EXECUTE'una DOKUNULMAZ.
- **anon istisnaları (AYNEN 4 satır):** `grant usage on schema public to anon;` (sigorta, bekçi
  sayımına dahil değil) · `grant select on public.plans to anon;` · `grant execute on function
  public.get_invitation_preview(text) to anon;` · `grant execute on function
  public.role_can(text,text) to anon;`
- **authenticated yazma izin listesi (11 kalem, AYNEN — revoke'lardan SONRA):** `attendance` I/U ·
  `daily_reports` I/U · `announcements` I/U · `announcement_templates` I/D · `events` I/U/D ·
  `classes` I/U · `class_teachers` I/D · `locations` I/U · `user_locations` I/D · `organizations`
  `grant update (name, phone, address, city, logo_url)` · `profiles` `grant update (full_name)`.
  Kolon-seviyesi SELECT maskeleri (`guardians`, `payments`, `subscriptions`, `drivers`,
  `prereg_submissions`) revoke listesinde SELECT olmadığı için etkilenmez — yeniden grant YAZILMAZ.
- **service_role nokta atışı (5):** `revoke execute on function
  public.lottery_shuffle(uuid[],bytea), public.effective_feature(uuid,text),
  public.cancel_attendance_alert(jsonb), public.save_alert_rules(jsonb),
  public.save_alert_template(jsonb) from service_role;`
- **Sigorta grant'ları (idempotent):** `grant execute on function
  public.accounting_children_list(…), public.get_org_health_roster(…) to authenticated;`
  (imzalar repodan alınır) + 11 policy fonksiyonu — **imzalar `pg_proc`'tan doğrulanır**.
- **Bekçi 95:** `supabase/tests/database/95_g40_grant_paritesi.sql`, `begin; … rollback;`,
  `plan(32)`; NULL-güvenli kalıp `coalesce(p.proacl, acldefault('f'::"char", p.proowner))` /
  `coalesce(c.relacl, acldefault((case when c.relkind='S' then 's' else 'r' end)::"char",
  c.relowner))`; 9 iddia grubu (spec §4.2/1-9). Çift ölçüm: `has_*_privilege` ile aynı iddialar.
- **Kırılan assert'ler (ÖLÇÜLMÜŞ — spec §4.1 "24 / 12" der; gerçekte 22 assert / 10 dosya,
  `61`/`62` role_can istisnası sayesinde DEĞİŞMEZ):** `01_platform` (#15,#16) ·
  `02_domain_core` (#9) · `04_fees` (#6) · `05_lottery` (#14-#18) · `06_invite_accept` (#6) ·
  `07_onboarding` (#4) · `15_saglamlastirma` (#23,#24) · `61_bulletins_rpc` (#13) · `62_uyari_sema`
  (#122) · `66_mfa_aal_politika` (#9,#10) · `90_g38_destek_oturumu` (#63,#68,#69,#74,#76,#77) ·
  `supabase/tests/veli_portali.sql` (#16). Çözüm sınıfları: `61`/`62` → role_can istisnasıyla
  kendiliğinden yeşil (DEĞİŞMEZ); `06`/`07` → beklenti `'42501'` + ad notu; diğerleri → test-içi
  grant ilgili bölümün başına, yorumla; **`set local role postgres` YASAK**; RLS/trigger iddiası
  taşıyan assert `'42501', null`'a ÇEVRİLMEZ.
- **CLI pini:** `npx -y $SUPABASE_CLI` — `saas-ci.yml:51-52` (2) · `saas-deploy.yml:45,46,47,48`
  (4, `secrets set` dahil) · `saas-e2e.yml:44,51` (2); her workflow `jobs.<id>.env: SUPABASE_CLI:
  supabase@2.116.0`. Yerel komutlar bu plan boyunca `npx -y supabase@2.116.0 …`. `config.toml`'a
  `auto_expose_new_tables` YAZILMAZ.
- **Kabul (spec §9):** tam pgTAP 91 dosya yeşil (90 + 95); vitest 243/4300 değişmez; yerel sayım
  anon EXECUTE = 2, anon tablo = {plans SELECT}, authenticated INSERT 9 tablo, x/t/m 0/72; Katman
  A kanıtı; dumanlar; dev prova sayımları + sahiplik %100 postgres.
- **Commit:** Türkçe gövde, tip `feat|fix|test|docs|chore`, trailer `Co-Authored-By: Claude Fable
  5 <noreply@anthropic.com>`; yalnız yerel, `dev` dalı; push YOK.
- **Yeşil-görev kuralı:** Task 1 tek commit'te migration + bekçi + **10 pgTAP dosyasında 22 assert**
  düzeltmesi (toplam 12 dosya: 2 yeni + 10 değişen; ara commit kırmızı olamaz); her görev sonunda
  `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` tamamı yeşil +
  `apps/web` vitest/lint/build yeşil.

---

### Task 1: Migration + bekçi 95 + 10 dosyada assert düzeltmeleri (tek commit)

**Files:**
- Create `supabase/migrations/20260828260000_g40_grant_paritesi.sql`
- Create `supabase/tests/database/95_g40_grant_paritesi.sql`
- Modify `supabase/tests/database/01_platform.sql`
- Modify `supabase/tests/database/02_domain_core.sql`
- Modify `supabase/tests/database/04_fees.sql`
- Modify `supabase/tests/database/05_lottery.sql`
- Modify `supabase/tests/database/06_invite_accept.sql`
- Modify `supabase/tests/database/07_onboarding.sql`
- Modify `supabase/tests/database/15_saglamlastirma.sql`
- Modify `supabase/tests/database/66_mfa_aal_politika.sql`
- Modify `supabase/tests/database/90_g38_destek_oturumu.sql`
- Modify `supabase/tests/veli_portali.sql`  ⚠ **`tests/database/` DIŞINDADIR**
- **DEĞİŞMEZ (dokunulmaz):** `supabase/tests/database/61_bulletins_rpc.sql`,
  `62_uyari_sema.sql` (role_can istisnası bekçileri — Step 20'de yeşil olduğu DOĞRULANIR),
  `68_g26_erisim_grant.sql` (#10/#12 kendiliğinden yeşile döner),
  `supabase/config.toml`, `.github/workflows/*` (Task 2), `teknik-mimari.md` / `CLAUDE.md` (Task 4).

#### Interfaces

**Consumes (bu görev başlamadan var olan girdiler):**
- `docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md` §2 (hedef model), §3
  (migration), §4 (test stratejisi), §9 (kabul).
- Yerel Supabase yığını: konteyner `supabase_db_anaokulu`, imaj
  `public.ecr.aws/supabase/postgres:17.6.1.165`, PostgreSQL 17.6, pgTAP 1.3.3, CLI 2.116.0.
- Dizin ucu `supabase/migrations/20260828250000_g39_kullanim_tz.sql` — yeni damga bundan BÜYÜK.
- Bugünkü pgTAP tabanı: **Files=90** (89 × `tests/database/*.sql` + `tests/veli_portali.sql`),
  **Tests=4191**, 31 dosya / 79 `not ok` (ortam sürüklenmesi; `docs/audit/39-denetim-kullanim.md`
  §3 + §6).
- `apps/web` tabanı: vitest **243 dosya / 4300 test**, lint temiz, build başarılı, bundle
  **231.06 KB / 260.00 KB** (`docs/audit/39-denetim-kullanim.md` "vitest / lint / build / bundle").

**Produces (sonraki görevlerin tükettiği çıktılar):**
- `supabase/migrations/20260828260000_g40_grant_paritesi.sql` — **ACL modelinin tek kaynağı**.
  Task 4 (`teknik-mimari.md` §4 "Grant modeli (G40)") bu dosyanın bölüm başlıklarına atıf yapar.
- `supabase/tests/database/95_g40_grant_paritesi.sql` — **plan(32)**, 9 iddia grubu + C1 kaydı.
  Task 2'nin CLI pini bu bekçiyi CI'da koşturur; Task 4 kapanış raporunda `plan(N)` = **32** yazılır.
- **ACL sayım bloğunun TEK kaynağı Task 3'ün §S bölümüdür** (`$G40P\sayim.sql`).
  Task 1 Step 3 (migration ÖNCESİ taban) ve Step 22 (migration SONRASI) o dosyayı AYNEN koşar;
  Task 3 ve Task 5 de aynı dosyayı koşar. Etiketler S1/S1b/S2/S2b/S3/S3b/S4/S5/S6/S7/S8/S9/S10'dur
  ve rapor tablolarında (Task 3 §4, Task 4 §4, Task 5 §7.4) AYNI anlamı taşır.
  ⚠ S10 (sahiplik) `pg_class`ı relkind SÜZGECİ OLMADAN sayar → yerelde 327 nesne; relkind
  `r,p,v,m,f,S` ile sayılırsa 74 çıkar. Raporlarda 327 kullanılır.
- Sayısal çıktı (Task 4 raporuna): pgTAP **Files=91 / Tests=4223**, yerel ACL sayımı
  önce/sonra tablosu (Step 3 ↔ Step 22).
- Test-içi grant kalıbı (Step 10-19) — Task 4'ün "test-içi grant kalıbı" doküman maddesinin kanıtı.

#### Notlar (uygulayıcı için — BAĞLAYICI)

1. **`db reset` KOŞULUR** (bu görev yerel şemayı yeniden kurar). Salt-okuma sınırı yalnız keşif
   adımları içindir.
2. **Tek dosya pgTAP koşumu** (G38/G39 kalıbı — `supabase test db` tüm dosyaları koşar, tek dosya
   için bu kullanılır):
   ```
   docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu \
     psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/<dosya>.sql
   ```
   Her pgTAP dosyası `begin; … rollback;` sarmalıdır — koşum kalıcı DB değişikliği YAPMAZ.
3. **Satır sonları:** `01_platform`, `02_domain_core`, `66_mfa_aal_politika`,
   `90_g38_destek_oturumu` çalışma ağacında **LF**; `04_fees`, `05_lottery`, `06_invite_accept`,
   `07_onboarding`, `15_saglamlastirma`, `veli_portali` **CRLF**'tir (`git config core.autocrlf =
   true`, git index'te hepsi LF). Bu yüzden **Write DEĞİL Edit kullanılır** — tüm dosyayı yeniden
   yazmak sahte bir "her satır değişti" diff'i üretir.
4. Aşağıdaki ESKİ/YENİ blokların hepsi **METİNLE bulunur**; satır numaraları yalnız yön
   göstericidir (HEAD `d1174b02` anındaki değerler).
5. **`set local role postgres` YASAK** (spec §4.1): `postgres` 70 tablonun sahibi ve
   `rolbypassrls = t`; bu rol altında `90_g38` #72/#80 geçer ve KIRILIR, `66_mfa` #9 yeşil kalır
   ama hiçbir şey kanıtlamaz.

---

#### Steps

- [ ] **Step 1 — Temiz çalışma ağacı doğrula.**
  Run: `cd "e:/Proje/Kayıt" && git status --porcelain && git rev-parse --abbrev-ref HEAD`
  Expected: çıktı boş (hiç satır yok) + `dev`.

- [ ] **Step 2 — Yerel yığını ayağa kaldır / doğrula.**
  Run: `cd "e:/Proje/Kayıt" && docker exec supabase_db_anaokulu psql -U postgres -d postgres -t -c "select version();"`
  Expected: `PostgreSQL 17.6 on x86_64-pc-linux-gnu…`. Konteyner yoksa önce
  `npx -y supabase@2.116.0 start` koşulur.

- [ ] **Step 3 — Taban (migration ÖNCESİ) ACL sayımı — kapanış raporunun "önce" sütunu.**
  ⚠ **ACL sayım bloğunun TEK kaynağı Task 3'ün §S bölümüdür** — orada verilen SQL AYNEN
  `$G40P\sayim.sql` olarak yazılır ve burada koşulur (ayrı/ikinci bir sayım bloğu YAZILMAZ).
  `$G40P` kısaltmasının tam açılımı §S başlığındadır.
  Run: `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -q -t -A -F'|' -f - < "C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p/sayim.sql"`
  Expected (ÖLÇÜLDÜ, 2026-08-27) — §Ö tablosunun **"Yerel (G39 ucu, migration ÖNCESİ)"**
  sütunuyla BİREBİR:
  ```
  S1  (anon etkin EXECUTE)                       78
  S2b (anon_select|anon_insert|toplam)           45|44|72
  S3b (auth_insert|auth_xtm|toplam)              58|59|72
  S4  (authenticated kolon UPDATE)               organizations × 5 kolon
  S5  (PUBLIC(0) EXECUTE)                        22
  S6  (sequence anon/auth satiri)                12 satir
  S7  (pg_default_acl sizintisi r|f|S)           16|2|6
  S8  (5 yardimcida service_role EXECUTE)        5/5 `t`
  S9  (11 policy fonksiyonunda dogrudan EXECUTE) 11/11 `t`
  S10 (sahiplik)                                 postgres|327 · postgres|182
  ```
  ⚠ `-t` verilmezse psql her sorgunun başına sütun başlığını, sonuna `(N rows)` altbilgisini
  basar; yukarıdaki beklenti `-t` (başlıksız) koşum içindir.
  Bu değerler `docs/audit/40-grant-paritesi.md` §4'ün "önce" sütununa AYNEN geçer (Task 4).

- [ ] **Step 4 — Bekçi dosyasını yaz: `supabase/tests/database/95_g40_grant_paritesi.sql`.**
  İçerik aşağıdaki §"Bekçi 95 — tam dosya" bölümünde BİREBİR verilmiştir (plan(32)).
  Expected: dosya oluştu, `grep -c "select is(\|select cmp_ok(" supabase/tests/database/95_g40_grant_paritesi.sql` → `32`.

- [ ] **Step 5 — Bekçi 95'i migration ÖNCESİ koş (RED kapısı).**
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/95_g40_grant_paritesi.sql`
  Expected (ÖLÇÜLDÜ 2026-08-27, geri alınmış transaction): `1..32`, **16 `ok` / 16 `not ok`**.
  Kırmızı numaralar TAM OLARAK:
  `1, 5, 7, 8, 9, 11, 14, 15, 16, 18, 19, 21, 27, 28, 29, 30`.
  Tanı satırları (kritik olanlar):
  ```
  not ok 1  → have: 24   want: 0        (pg_default_acl sızıntısı)
  not ok 7  → have: 44   want: 0        (anon'un plans dışı etkin tablo hakkı)
  not ok 11 → have: true want: false    (authenticated children INSERT)
  not ok 14 → have: 22   want: 0        (PUBLIC EXECUTE)
  not ok 16 → have: 78   want: 2        (anon etkin EXECUTE)
  not ok 19 → have: 12   want: 0        (sequence sızıntısı)
  not ok 21 → have: 5    want: 0        (service_role 5 yardımcı)
  not ok 27 → have: 4    want: 0        (C1 kaydı — 4 storage policy fonksiyonu anon'da AÇIK)
  not ok 28 → have: 16   want: 0        (YENİ tablo anon/auth/PUBLIC hakkı)
  not ok 30 → have: 6    want: 0        (YENİ sequence)
  ```
  ⚠ **`ok 31` migration ÖNCESİ de YEŞİLDİR** — Katman A'nın fonksiyon ayağının no-op olduğu
  iddiası hem önce hem sonra doğrudur; bu assert bir regresyon bekçisi değil, **kalıcı olgu
  kaydıdır** (yeni fonksiyon PUBLIC EXECUTE ile doğar → assert #14 tek zorlayıcı kapıdır).
  Aynı biçimde `ok 3`/`ok 4` (Katman A ön koşulu: sahiplik %100 `postgres`) ve `ok 23`/`ok 24`
  (TRUNCATE + kör-tarama sigortası) migration ÖNCESİ de yeşildir — üçü de kalıcı olgu/ön koşul
  kaydıdır, RED beklenmez.
  `ok 2, 3, 4, 6, 10, 12, 13, 17, 20, 22, 23, 24, 25, 26, 31, 32` yeşil.

- [ ] **Step 6 — Migration dosyasını yaz: `supabase/migrations/20260828260000_g40_grant_paritesi.sql`.**
  İçerik aşağıdaki §"Migration — tam dosya" bölümünde BİREBİR verilmiştir.
  Expected: dosya oluştu; `ls supabase/migrations/ | tail -1` → `20260828260000_g40_grant_paritesi.sql`
  (dizinin EN BÜYÜK damgası).

- [ ] **Step 7 — Şemayı yeniden kur (migration uygulanır).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 db reset`
  Expected: `Applying migration 20260828260000_g40_grant_paritesi.sql...` satırı görülür ve
  komut hatasız biter (`Finished supabase db reset.`).

- [ ] **Step 8 — Bekçi 95'i migration SONRASI koş (GREEN kapısı).**
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/95_g40_grant_paritesi.sql`
  Expected (ÖLÇÜLDÜ 2026-08-27, geri alınmış transaction'da migration uygulanarak): `1..32`,
  **32 `ok` / 0 `not ok`**.

- [ ] **Step 9 — Tam pgTAP koşusu: yalnız 22 assert / 10 dosya kırmızı olmalı.**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 test db`
  Expected (ÖLÇÜLDÜ): `Files=91`, `Tests=4223`; kırmızılar TAM OLARAK:
  ```
  01_platform          #15 #16
  02_domain_core       #9
  04_fees              #6
  05_lottery           #14 #15 #16 #17 #18
  06_invite_accept     #6
  07_onboarding        #4
  15_saglamlastirma    #23 #24
  66_mfa_aal_politika  #9 #10
  90_g38_destek_oturumu #63 #68 #69 #74 #76 #77
  veli_portali         #16
  ```
  **Toplam 22 kırmızı assert / 10 dosya.** ⚠ Spec §4.1 "24 / 12" der; aradaki fark
  `61_bulletins_rpc:13` ve `62_uyari_sema:122`'dir — simülasyon `role_can` anon istisnasını
  İÇERMİYORDU, migration onu içerdiği için bu ikisi **kendiliğinden yeşildir** (Step 20'de
  doğrulanır). `57_vasi_veli` (3) ve `59_class_memberships` (3) bugün kırmızıydı, bu koşuda
  **yeşildir** (G40 onları DÜZELTİR). `68_g26_erisim_grant` #10/#12 de yeşile döner.

- [ ] **Step 10 — `01_platform.sql`: test-içi grant (assert #15 + #16).**
  Neden: #15 `protect_platform_admin_flag` trigger mesajını bekler ama artık
  `42501 permission denied for table profiles` alır; #16 RLS mesajını bekler ama
  `42501 permission denied for table organization_members` alır.
  ESKİ (satır ~34, METİNLE bulunur — tek eşleşme):
  ```
    array[''::text], 'auth.users insert → profiles trigger ile açıldı');
  ```
  YENİ:
  ```
    array[''::text], 'auth.users insert → profiles trigger ile açıldı');

  -- G40 (20260828260000): gerçek ACL'de authenticated'in profiles UPDATE'i ve
  -- organization_members INSERT'i YOKTUR. Aşağıdaki iki TEST-İÇİ grant, assert 15'in
  -- protect_platform_admin_flag TRIGGER mesajını ve assert 16'nın RLS mesajını korur;
  -- dosya `begin; … rollback;` sarmalı olduğu için kalıcı ACL'ye SIZMAZ.
  -- Emsal (mekanik): 08_staff_classes.sql:357 ve 64_uyari_rpc.sql:94 — ikisi de test-ici
  -- GECICI tabloya grant verir. Burada ilk kez URETIM tablosuna test-ici grant veriliyor;
  -- guvenlik dayanagi ayni: dosya `begin; … rollback;` sarmalidir ve kalici ACL'ye SIZMAZ
  -- (Task 1 Step 22'nin migration SONRASI sayimi bunu ayrica dogrular).
  -- `set local role postgres` KULLANILMAZ (postgres tablo sahibi + BYPASSRLS —
  -- iddiayı anlamsızlaştırır).
  grant update (is_platform_admin) on table public.profiles to authenticated;
  grant insert on table public.organization_members to authenticated;
  ```
  ⚠ Grant satırları **`set local role authenticated;` (satır ~37) satırından ÖNCE**, dosya hâlâ
  `postgres` rolündeyken yer alır — bu blok dosyadaki TEK rol geçişinden öncedir.
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/01_platform.sql | grep -c "^not ok"`
  Expected: `0` (dosya 16/16 yeşil).

- [ ] **Step 11 — `02_domain_core.sql`: test-içi grant (assert #9).**
  Neden: #9 `new row violates row-level security policy for table "children"` bekler,
  `permission denied for table children` alır.
  ESKİ (satır ~40, METİNLE bulunur — tek eşleşme):
  ```
             where n.nspname='public' and c.relname='guardians'), true, 'guardians RLS açık');
  ```
  YENİ:
  ```
             where n.nspname='public' and c.relname='guardians'), true, 'guardians RLS açık');

  -- G40 (20260828260000): gerçek ACL'de authenticated'in children INSERT'i YOKTUR
  -- (yol yalnız DEFINER RPC). Assert 9'un RLS iddiasını korumak için TEST-İÇİ grant;
  -- transaction geri alınır, kalıcı ACL'ye sızmaz. `set local role postgres` KULLANILMAZ.
  grant insert on table public.children to authenticated;
  ```
  ⚠ Blok, satır ~43'teki `set local role authenticated;` (dosyadaki TEK rol geçişi) satırından
  ÖNCEDİR.
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/02_domain_core.sql | grep -c "^not ok"`
  Expected: `0` (12/12).

- [ ] **Step 12 — `04_fees.sql`: test-içi grant (assert #6).**
  ESKİ (satır 55, METİNLE bulunur — dosyadaki TEK `set local role` satırı):
  ```
  set local role authenticated;
  ```
  YENİ:
  ```
  -- G40 (20260828260000): gerçek ACL'de authenticated'in invoices INSERT'i YOKTUR
  -- (fatura yazma Edge Function işi). Assert 6'nın RLS iddiasını korumak için TEST-İÇİ
  -- grant; transaction geri alınır, kalıcı ACL'ye sızmaz.
  grant insert on table public.invoices to authenticated;

  set local role authenticated;
  ```
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/04_fees.sql | grep -c "^not ok"`
  Expected: `0` (8/8).

- [ ] **Step 13 — `05_lottery.sql`: test-içi grant (assert #14-#18).**
  ESKİ (satır 116, METİNLE bulunur — dosyadaki TEK `set local role` satırı):
  ```
  set local role authenticated;
  ```
  YENİ:
  ```
  -- G40 (20260828260000): gerçek ACL'de authenticated'in kura beş tablosunda yazma
  -- hakkı YOKTUR (tüm yazma SECURITY DEFINER RPC işi). Assert 14-18'in RLS iddialarını
  -- korumak için TEST-İÇİ grant; transaction geri alınır, kalıcı ACL'ye sızmaz.
  grant insert on table public.applications, public.lotteries, public.lottery_snapshots,
                      public.lottery_results, public.distributions to authenticated;

  set local role authenticated;
  ```
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/05_lottery.sql | grep -c "^not ok"`
  Expected: `0` (28/28).

- [ ] **Step 14 — `06_invite_accept.sql`: beklenti değişikliği (assert #6) — grant EKLENMEZ.**
  Neden: bu assert'in iddiası "anon bu RPC'yi çağıramaz"dır; G40 sonrası reddi RPC'nin iç rol
  kapısı (`P0001 yetkisiz`) değil **ACL** verir (`42501 permission denied for function
  accept_invitation`). İki SQLSTATE FARKLIDIR; iddia ACL'ye devredilebildiği için `'42501', null`
  kalıbı meşrudur (emsal: `66_mfa_aal_politika.sql:107-110`).
  ESKİ (satır ~34-36, METİNLE bulunur):
  ```
  select throws_ok(
    $$select public.accept_invitation('tok-f-gecerli')$$,
    'P0001', 'yetkisiz', 'anon accept_invitation çağıramaz');
  ```
  YENİ:
  ```
  -- G40 (20260828260000): anon'un EXECUTE'u kalktığı için reddi artık RPC'nin iç rol
  -- kapısı (P0001 yetkisiz) DEĞİL ACL veriyor: 42501 permission denied for function
  -- accept_invitation. P0001 ile 42501 FARKLI SQLSTATE'tir. RPC'nin iç kapısı bu
  -- dosyanın authenticated dalında (assert 7 "davet başka e-postaya: reddedilir")
  -- ayrıca kanıtlıdır — sahte-yeşil riski yoktur.
  select throws_ok(
    $$select public.accept_invitation('tok-f-gecerli')$$,
    '42501', null, 'anon accept_invitation çağıramaz (ACL kapısı)');
  ```
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/06_invite_accept.sql | grep -c "^not ok"`
  Expected: `0` (13/13).

- [ ] **Step 15 — `07_onboarding.sql`: beklenti değişikliği (assert #4) — grant EKLENMEZ.**
  ESKİ (satır ~19-21, METİNLE bulunur):
  ```
  select throws_ok(
    $$select public.create_organization_with_setup('{"name":"X Okulu","city":"İzmir"}'::jsonb)$$,
    'P0001', 'yetkisiz', 'anon okul kuramaz');
  ```
  YENİ:
  ```
  -- G40 (20260828260000): anon'un EXECUTE'u kalktığı için reddi artık RPC'nin iç rol
  -- kapısı (P0001 yetkisiz) DEĞİL ACL veriyor: 42501 permission denied for function
  -- create_organization_with_setup. P0001 ile 42501 FARKLI SQLSTATE'tir. RPC'nin iç
  -- kapıları bu dosyanın authenticated dalında (assert 5-6, gecersiz_girdi) ayrıca
  -- kanıtlıdır — sahte-yeşil riski yoktur.
  select throws_ok(
    $$select public.create_organization_with_setup('{"name":"X Okulu","city":"İzmir"}'::jsonb)$$,
    '42501', null, 'anon okul kuramaz (ACL kapısı)');
  ```
  ⚠ `20260826100000_g31_hukuki_metin_v2.sql:499` ve `20260729100000:144` bu fonksiyonu `anon`'a
  yeniden veriyordu; G40 damgası bunlardan BÜYÜK olduğu için son söz G40'ındır — bu yüzden
  beklenti güvenle `42501`'e çevrilebilir.
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/07_onboarding.sql | grep -c "^not ok"`
  Expected: `0` (15/15).

- [ ] **Step 16 — `15_saglamlastirma.sql`: test-içi grant (assert #23 + #24).**
  ⚠ Assert #21/#22 (`is_empty` SELECT prob'ları) ETKİLENMEZ — `idempotency_keys`/`rate_limits`
  revoke-SELECT listesinde DEĞİLDİR, `authenticated` tablo-seviyesi SELECT'i korur.
  ESKİ (satır 152, METİNLE bulunur — dosyadaki TEK `set local role` satırı):
  ```
  set local role authenticated;
  ```
  YENİ:
  ```
  -- G40 (20260828260000): gerçek ACL'de authenticated'in idempotency_keys/rate_limits
  -- INSERT'i YOKTUR (yalnız service_role yazar). Assert 23-24'ün "policy yok → RLS
  -- reddi" iddiasını korumak için TEST-İÇİ grant; transaction geri alınır, kalıcı
  -- ACL'ye sızmaz. Assert 21-22 (SELECT prob'ları) ETKİLENMEZ.
  grant insert on table public.idempotency_keys, public.rate_limits to authenticated;

  set local role authenticated;
  ```
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/15_saglamlastirma.sql | grep -c "^not ok"`
  Expected: `0` (24/24).

- [ ] **Step 17 — `66_mfa_aal_politika.sql`: test-içi grant (assert #9 + #10).**
  Neden: #9 bir **pozitif** iddiadır (`lives_ok` — faktörsüz U2'nin aal1 JWT'siyle INSERT'i
  BAŞARILI olmalı; `mfa_aal2_kapisi`'nın opted-in olduğunun kanıtı); ACL reddi bu iddiayı
  imkânsızlaştırır. #10 (satır-sayısı sigortası, 3 satır) #9'a bağlıdır. #7 (negatif eş) grant'la
  yeniden GERÇEK RLS reddine döner — grant olmadan "42501" ile sahte-yeşil kalırdı.
  ESKİ (satır 68-70, METİNLE bulunur — dosyada `set local role authenticated;` İKİ KEZ geçer,
  bu yüzden anchor ÜÇ SATIRDIR):
  ```
  set local role authenticated;

  -- Y1 — U1 (faktör VAR), aal1 -> 0 satır (asıl zorlama).
  ```
  YENİ:
  ```
  -- G40 (20260828260000): gerçek ACL'de authenticated'in children INSERT'i YOKTUR.
  -- Assert 9 bir POZİTİF iddiadır (opted-in kanıtı: faktörsüz U2 aal1 ile YAZABİLMELİ)
  -- ve assert 10 ona bağlıdır; assert 7'nin negatif eşi de grant'la GERÇEK RLS reddine
  -- döner (grant olmadan ACL reddi sahte-yeşil üretirdi). TEST-İÇİ grant; transaction
  -- geri alınır, kalıcı ACL'ye sızmaz.
  grant insert on table public.children to authenticated;

  set local role authenticated;

  -- Y1 — U1 (faktör VAR), aal1 -> 0 satır (asıl zorlama).
  ```
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/66_mfa_aal_politika.sql | grep -c "^not ok"`
  Expected: `0` (15/15).

- [ ] **Step 18 — `90_g38_destek_oturumu.sql`: test-içi grant (assert #63, #68, #69, #74, #76, #77).**
  Neden: altısı da G38'in `destek_yazma_bekci` **trigger** mesajını (`P0001 salt_okuma` /
  `P0001 destek_oturumu_yasak`) ya da yazma modunda `lives_ok`'u iddia eder; ACL reddi trigger'a
  ULAŞMAZ. ⚠ Assert #72 (`storage.objects` RESTRICTIVE) ve #80/#81 (`organizations` kolon kilidi)
  ETKİLENMEZ — `storage` şeması kapsam dışıdır ve kolon kilidi migration'da yeniden kurulur.
  ESKİ (satır 488, METİNLE bulunur — tek eşleşme):
  ```
  -- C3. SALT-OKUMA (padmin, S1 = write_requested true / karar NULL) — 63-72.
  ```
  YENİ:
  ```
  -- G40 (20260828260000): gerçek ACL'de authenticated'in children/organization_members
  -- INSERT'i ve subscriptions UPDATE'i YOKTUR. Aşağıdaki üç hak, C3 (salt-okuma) ve C4
  -- (yazma modu) bölümlerinin destek_yazma_bekci TRIGGER iddialarını korumak için
  -- TEST-İÇİ verilir — ACL reddi trigger'a ULAŞMAZ ve P0001 mesajı hiç üretilmez.
  -- Transaction geri alınır, kalıcı ACL'ye sızmaz. `set local role postgres` KULLANILMAZ
  -- (postgres BYPASSRLS + tablo sahibi; assert 72 ve 80 o rol altında KIRILIR).
  -- subscriptions'ın kolon-seviyesi SELECT maskesi (organization_id + status) korunur;
  -- assert 68/76'nın where'i ve set'i bu iki kolona dokunur.
  grant insert on table public.children, public.organization_members to authenticated;
  grant update on table public.subscriptions to authenticated;

  -- C3. SALT-OKUMA (padmin, S1 = write_requested true / karar NULL) — 63-72.
  ```
  ⚠ Blok, satır 489'daki `set local role authenticated;` satırından ÖNCEDİR ve o noktada dosya
  `postgres` rolündedir (en son rol sıfırlaması satır 419'daki `reset role;`).
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/90_g38_destek_oturumu.sql | grep -c "^not ok"`
  Expected: `0` (154/154).

- [ ] **Step 19 — `supabase/tests/veli_portali.sql`: test-içi grant (assert #16).**
  ⚠ Bu dosya **`supabase/tests/database/` DIŞINDADIR** ama `supabase test db` onu koşar.
  ESKİ (satır 162-165, METİNLE bulunur — dosyada `set local role authenticated;` ONDAN FAZLA kez
  geçer, bu yüzden anchor DÖRT SATIRDIR):
  ```
  set local role authenticated;
  select set_config('request.jwt.claims','{"sub":"61111111-0000-0000-0000-000000000003","role":"authenticated"}', true);

  -- (3) Aidat:
  ```
  YENİ:
  ```
  -- G40 (20260828260000): gerçek ACL'de authenticated'in kvkk_requests INSERT'i YOKTUR
  -- (yazma yolu yalnız create_kvkk_request DEFINER RPC'si). Assert 16'nın RLS iddiasını
  -- korumak için TEST-İÇİ grant; transaction geri alınır, kalıcı ACL'ye sızmaz.
  grant insert on table public.kvkk_requests to authenticated;

  set local role authenticated;
  select set_config('request.jwt.claims','{"sub":"61111111-0000-0000-0000-000000000003","role":"authenticated"}', true);

  -- (3) Aidat:
  ```
  Run: `cd "e:/Proje/Kayıt" && docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/veli_portali.sql | grep -c "^not ok"`
  Expected: `0` (57/57).

- [ ] **Step 20 — `61`/`62`/`68` DEĞİŞMEZ doğrulaması (dosyalara DOKUNULMADIĞININ kanıtı).**
  `61_bulletins_rpc:13` ve `62_uyari_sema:122`, `anon`'un `role_can(text,text)` EXECUTE'unun
  AÇIK KALDIĞINI iddia eden İKİ KALICI BEKÇİDİR; migration'ın anon istisnası (§B2, 4. satır)
  tam da bunun içindir. `68_g26_erisim_grant` #10/#12 (`locations` DELETE / `user_locations`
  UPDATE yok) izin listesi sayesinde kendiliğinden yeşile döner.
  Run:
  ```
  cd "e:/Proje/Kayıt" && for b in 61_bulletins_rpc 62_uyari_sema 68_g26_erisim_grant; do \
    printf "%s: " "$b"; \
    docker exec -i -e PGCLIENTENCODING=UTF8 supabase_db_anaokulu psql -U postgres -d postgres -q -X -t -A -f - < supabase/tests/database/$b.sql | grep -c "^not ok"; \
  done && git status --porcelain supabase/tests/database/61_bulletins_rpc.sql supabase/tests/database/62_uyari_sema.sql supabase/tests/database/68_g26_erisim_grant.sql
  ```
  Expected (ÖLÇÜLDÜ): `61_bulletins_rpc: 0` (128/128) · `62_uyari_sema: 0` (129/129) ·
  `68_g26_erisim_grant: 0` (26/26); `git status --porcelain` çıktısı **BOŞ** (üç dosya da
  değişmemiş).

- [ ] **Step 21 — Tam pgTAP koşusu: TAMAMI YEŞİL.**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 test db`
  Expected: `Files=91`, `Tests=4223`, `Failed=0`, `Result: PASS`.
  (Taban 90 dosya / 4191 assert idi; +1 dosya `95_g40_grant_paritesi.sql` ve +32 assert.)

- [ ] **Step 22 — Migration SONRASI ACL sayımı — kapanış raporunun "sonra" sütunu.**
  Step 3'ün AYNI dosyası (§S bloğu) koşulur — ikinci bir sayım bloğu yazılmaz.
  Run: `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -q -t -A -F'|' -f - < "C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p/sayim.sql"`
  Expected (ÖLÇÜLDÜ, geri alınmış transaction'da migration uygulanarak):
  ```
  S1  (anon etkin EXECUTE)                       2
  S1b (anon EXECUTE alan fonksiyonlar)           get_invitation_preview(text), role_can(text,text)
  S2  (anon tablo/view haklari)                  tek satir: plans|SELECT
  S2b (anon_select|anon_insert|toplam)           1|0|72
  S3  (authenticated yazma haklari)              9 tablo (izin listesi)
  S3b (auth_insert|auth_xtm|toplam)              9|0|72
  S4  (authenticated kolon UPDATE)               6 satir (organizations × 5 + profiles.full_name)
  S5  (PUBLIC(0) EXECUTE)                        0
  S6  (sequence anon/auth satiri)                0 satir
  S7  (pg_default_acl sizintisi r|f|S)           0|0|0
  S8  (5 yardimcida service_role EXECUTE)        5/5 `f`
  S9  (11 policy fonksiyonunda dogrudan EXECUTE) 11/11 `t`
  S10 (sahiplik)                                 postgres|327 · postgres|182
  ```
  Ayrıntı prob'larının satır satır beklenen çıktıları Task 3 §S bloğunun altındaki tabloda
  birebir yazılıdır.

- [ ] **Step 23 — `apps/web` vitest (regresyon yok kanıtı).**
  Run: `cd "e:/Proje/Kayıt/apps/web" && npm run test -- --run`
  Expected: `Test Files  243 passed (243)`, `Tests  4300 passed (4300)`, 0 skip — G39 tabanıyla
  BİREBİR (G40 yalnız DB ayrıcalıklarına dokunur, frontend'e sıfır etki).

- [ ] **Step 24 — `apps/web` lint.**
  Run: `cd "e:/Proje/Kayıt/apps/web" && npm run lint`
  Expected: çıktı temiz, 0 hata (`apps/web` + `packages/shared`).

- [ ] **Step 25 — `apps/web` build + bundle bütçesi.**
  Run: `cd "e:/Proje/Kayıt/apps/web" && npm run build && npm run check:bundle`
  Expected: `tsc --noEmit` hatasız + `vite build` başarılı; `check:bundle` →
  `231.06 KB / 260.00 KB → BAŞARILI` (G39 tabanıyla aynı; sapma varsa 0.00 KB olmalıdır).

- [ ] **Step 26 — Tek commit (yerel; push YOK).**
  Run:
  ```
  cd "e:/Proje/Kayıt" && git add supabase/migrations/20260828260000_g40_grant_paritesi.sql \
    supabase/tests/database/95_g40_grant_paritesi.sql \
    supabase/tests/database/01_platform.sql supabase/tests/database/02_domain_core.sql \
    supabase/tests/database/04_fees.sql supabase/tests/database/05_lottery.sql \
    supabase/tests/database/06_invite_accept.sql supabase/tests/database/07_onboarding.sql \
    supabase/tests/database/15_saglamlastirma.sql supabase/tests/database/66_mfa_aal_politika.sql \
    supabase/tests/database/90_g38_destek_oturumu.sql supabase/tests/veli_portali.sql \
  && git status --porcelain
  ```
  Expected: yalnız 12 dosya sahnelenmiş (`A` × 2, `M` × 10), sahnelenmemiş değişiklik YOK.
  Sonra (Task 2/4/5 ile AYNI kalıp — Bash heredoc):
  ```bash
  cd "e:/Proje/Kayıt" && git commit -q -F - <<'EOF'
  feat(guvenlik): Data API grant paritesi — anon/authenticated toptan revoke + kapali izin listesi + bekci 95 (G40 Task 1)

  Katman A: alter default privileges for role postgres (tablo + sequence "kimse
  erisemez" dogar; fonksiyon ayagi bilincli no-op, hard-wired PUBLIC EXECUTE
  kaldirilamaz). Katman B: sema-genel toptan revoke + kapali istisna listeleri
  (anon = plans SELECT + get_invitation_preview + role_can; authenticated =
  yalniz SELECT + 11 kalemlik yazma listesi; service_role 5 yardimcida nokta
  atisi). Yeni kalici bekci 95_g40_grant_paritesi.sql (32 assert, aclexplode +
  NULL-guvenli acldefault kalibi, Katman A hassasiyet kaniti + sahiplik on kosulu
  + storage policy zinciri C1 kaydi dahil).

  Yerel olcum: anon EXECUTE 78 -> 2, anon SELECT tablo 45 -> 1, authenticated
  INSERT 58 -> 9, authenticated TRIGGER/REFERENCES/MAINTAIN 59 -> 0, PUBLIC
  EXECUTE 22 -> 0, sequence sizintisi 12 -> 0, pg_default_acl sizintisi 24 -> 0.

  10 pgTAP dosyasinda 22 assert duzeltildi: sekizinde TEST-ICI grant (RLS/trigger
  semantigi birebir korunur), 06_invite_accept ve 07_onboarding'de beklenti
  P0001 -> 42501 (anon EXECUTE'u kalkti). 61_bulletins_rpc ve 62_uyari_sema
  DEGISMEDI (role_can anon istisnasi korundu).

  pgTAP Files=91 Tests=4223 PASS - vitest 243/4300 - bundle 231.06/260.00

  Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
  EOF
  ```
  ⚠ Heredoc satırlarındaki baştaki 2 boşluğu KOPYALAMAYIN — commit gövdesi girintisiz yazılır
  (yukarıdaki blok okunabilirlik için girintilidir). Expected: tek commit oluştu;
  `git log --oneline -1` → `feat(guvenlik): Data API grant paritesi …(G40 Task 1)`;
  `git status --porcelain` boş.

---

### Migration — tam dosya

**Dosya:** `supabase/migrations/20260828260000_g40_grant_paritesi.sql`

```sql
-- G40 Task 1 (docs/plans/40-grant-paritesi.md) — Data API grant paritesi.
-- Spec: docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md §2 (hedef
-- model) + §3 (Katman A/B) + §4.2 (bekçi 95).
--
-- ════════════════════════════════════════════════════════════════════
-- KÖK NEDEN
-- ════════════════════════════════════════════════════════════════════
-- Supabase postgres imajı `public` şeması için `pg_default_acl` girdileri taşır
-- (sahip `postgres` ve `supabase_admin`):
--   r → postgres,anon,authenticated,service_role = arwdDxtm
--   f → postgres,anon,authenticated,service_role = X
--   S → postgres,anon,authenticated,service_role = rwU
-- Yani yeni her tablo/view `anon`+`authenticated`+`service_role`'e tam hak, yeni
-- her fonksiyon üçüne de EXECUTE alır. Eski CLI (≤2.114.0) yerelde bunları
-- `supabase start` / `db reset` sırasında geri alıyordu; 2.116.0
-- (`api.auto_expose_new_tables` varsayılanı false → true, CLI PR #6337) ARTIK
-- ALMIYOR — yerel yığın ilk kez hosted gerçeğini birebir taklit ediyor.
-- Repodaki migration'ların çoğu yalnız `revoke … from public` yazdığı için
-- (`PUBLIC` sözde-rolü ile `anon` AYRI grantee'lerdir) DOĞRUDAN grant'lar
-- silinmiyordu. `20260823100000_g27_medya_anon_revoke.sql:12-24`'teki "yerel
-- imajda bu default-priv mekanizması YOK" cümlesinin ikinci yarısı bu sürüm
-- sıçramasıyla GEÇERSİZ oldu.
--
-- ÖLÇÜM — canlı `anaokulu-prod` (ref xynjhmbloskdjfkeefjc, 2026-08-27, salt-okuma):
--   anon EXECUTE 74/154 · anon INSERT 42/66 · authenticated INSERT 56/66 ·
--   authenticated 59 tabloda TRIGGER/REFERENCES/MAINTAIN.
-- ÖLÇÜM — yerel, bu migration ÖNCESİ:
--   anon etkin EXECUTE 78/182 · anon SELECT 45/72 · anon INSERT 44/72 ·
--   authenticated INSERT 58/72 · x/t/m 59/72 · PUBLIC EXECUTE 22 ·
--   sequence sızıntısı 12 · pg_default_acl sızıntısı 24.
-- ÖLÇÜM — yerel, bu migration SONRASI (beklenen):
--   anon EXECUTE 2 · anon SELECT 1 (yalnız plans) · anon INSERT 0 ·
--   authenticated INSERT 9 · x/t/m 0 · PUBLIC EXECUTE 0 · sequence 0 · defacl 0.
--
-- ════════════════════════════════════════════════════════════════════
-- ⚠ SIRA LOAD-BEARING
-- ════════════════════════════════════════════════════════════════════
-- Tablo-seviyesi `revoke update`, o tablodaki KOLON `attacl` girdilerini de
-- siler (ampirik). Bu yüzden BÖLÜM B3'te ÖNCE toptan revoke, SONRA
-- `organizations` (5 kolon) ve `profiles(full_name)` kolon grant'ı gelir.
-- Ters sırada G38'in kolon kilidi (20260828200000:200-202) SESSİZCE ÖLÜRDÜ.
--
-- KİLİT/SÜRE: GRANT/REVOKE yalnız pg_class/pg_proc/pg_attribute katalog satırını
-- günceller; hedef tabloda hiçbir ilişki kilidi ALMAZ (pg_locks ile ölçüldü —
-- karşılaştırma: `alter table … add column` → AccessExclusiveLock). Süre etkisi
-- ihmal edilebilir.
--
-- BEKÇİ: supabase/tests/database/95_g40_grant_paritesi.sql (32 assert;
-- aclexplode + NULL-güvenli `coalesce(acl, acldefault(…))` küme-eşitliği;
-- `function_privs_are`/`table_privs_are` ETKİN yetkiyi ölçer ve PUBLIC/doğrudan
-- ayrımı yapamaz — bu yüzden kullanılmadı).
--
-- ⚠ YENİ NESNE KURALI (CLAUDE.md'ye Task 2'de yazılır; bekçi 95 kilitler):
--   • Yeni TABLO ve SEQUENCE "kimse erişemez" doğar → gerekiyorsa AÇIK
--     `grant select … to authenticated` yazılmalıdır.
--   • Yeni FONKSİYON "kapalı" DOĞAMAZ: PostgreSQL'in hard-wired varsayılanı
--     `acldefault('f', owner) = {=X/owner, owner=X/owner}` nesne yaratılırken
--     `pg_default_acl` ile BİRLEŞTİRİLİR; aşağıdaki 3./4. ifade bu girdiyi
--     KALDIRAMAZ (5 varyant denendi, hepsinde
--     `has_function_privilege('anon', …) = true`). Bu yüzden HER yeni fonksiyon
--     migration'ında ÜÇLÜ REVOKE bloğu ZORUNLUDUR ve tek zorlayıcı kapı bekçi
--     95'in 14 numaralı assert'idir (spec §4.2 iddia grubu 4).
--
-- ════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback)
-- ⚠ UYARI: aşağıdaki blok G40'ı geri almakla KALMAZ — 2. maddedeki `grant all …`
-- satırları 20260727 kuşağının hâline döner ve arada yazılmış TÜM nokta atışı
-- revoke'ları siler. ÖLÇÜLDÜ (geri alınmış transaction, 2026-08-27):
--   anon EXECUTE 78 → 182 (TÜMÜ) · anon SELECT tablo 45 → 72 (TÜMÜ) ·
--   anon INSERT 44 → 72 · authenticated INSERT 58 → 72 · x/t/m 59 → 72 ·
--   PUBLIC EXECUTE 22 → 0 (bu GERİ GELMEZ).
-- Kırılan bekçiler: 95_g40 (16'sı G40'a ait, kalanı ön koşul/olgu kaydı) +
-- 68_g26_erisim_grant (9 — G26 PII kolon maskeleri!) + 61_bulletins_rpc (11) +
-- 62_uyari_sema (6) + 75_g27_medya_acl (4).
-- Bilinçli bir karar olmadan uygulanmaz. YALNIZ G40'ı geri almak isteniyorsa
-- 2. madde ATLANIR (yalnız 1./3./4./5. maddeler koşulur); G40'ın toptan
-- revoke'unun geri alınması gerekiyorsa hedef tablolar TEK TEK yazılır.
--
--   -- 1) Katman A'nın tersi:
--   alter default privileges for role postgres in schema public
--     grant select, insert, update, delete, truncate, references, trigger, maintain
--     on tables to anon, authenticated;
--   alter default privileges for role postgres in schema public
--     grant usage, select, update on sequences to anon, authenticated;
--   alter default privileges for role postgres in schema public
--     grant execute on functions to anon, authenticated;
--   alter default privileges for role postgres in schema public
--     grant execute on functions to public;
--
--   -- 2) Katman B'nin tersi (20260727214711_platform.sql:233-234 kuşağının hâli):
--   -- ⚠ AŞIRI GENİŞ — yalnız "sıfırdan kur" senaryosunda; normal geri almada ATLANIR:
--   grant usage on schema public to anon, authenticated, service_role;
--   grant all on all tables in schema public to anon, authenticated, service_role;
--   grant all on all sequences in schema public to anon, authenticated, service_role;
--   grant all on all routines in schema public to anon, authenticated, service_role;
--
--   -- 3) G26'nın TRUNCATE bekçisi geri konur (20260818110000_g26_truncate_revoke.sql):
--   revoke truncate on all tables in schema public from anon, authenticated;
--
--   -- 4) G38'in organizations kolon kilidi geri konur (20260828200000:200-202):
--   revoke update on table public.organizations from authenticated;
--   revoke update on table public.organizations from anon;
--   grant update (name, phone, address, city, logo_url) on table public.organizations to authenticated;
--
--   -- 5) profiles G40 ÖNCESİ hâline döner (tablo-seviyesi UPDATE):
--   revoke update (full_name) on table public.profiles from authenticated;
--
--   -- 6) 10 pgTAP dosyasındaki TEST-İÇİ grant'lar ve beklenti değişiklikleri de
--   --    geri alınır (aksi halde 22 assert sahte-yeşil kalır).
-- ════════════════════════════════════════════════════════════════════


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — Katman A: geleceğe kilit (tablo + sequence)
-- Yalnız `for role postgres`; `service_role` BİLİNÇLİ OLARAK DIŞARIDA
-- (Supabase sözleşmesi — 20260828180000:79). `supabase_admin` sahipli default
-- ACL'e postgres DOKUNAMAZ (`permission denied to change default privileges`);
-- yerelde `public`'teki 327/327 nesnenin sahibi `postgres`'tir, hosted'da aynı
-- olduğu §7 sahiplik prob'uyla doğrulanır.
-- ════════════════════════════════════════════════════════════════════

alter default privileges for role postgres in schema public
  revoke select, insert, update, delete, truncate, references, trigger, maintain
  on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke usage, select, update on sequences from anon, authenticated;

-- ⚠ Aşağıdaki İKİ ifade fonksiyonlar için FİİLEN NO-OP'tur (yukarıdaki "YENİ
--   NESNE KURALI" notu). Supabase'in resmî reçetesiyle uyum ve niyetin yazılı
--   kalması için bırakılıyor; gerçek koruma bekçi 95'in 14 numaralı assert'i
--   (spec §4.2 iddia grubu 4) + üçlü revoke kuralıdır.
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke execute on functions from public;


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B1 — anon: `public` şemasında toptan geri alma
-- Şema-genel formlar kullanılır (katalog döngüsü YOK): `storage`'a taşmaz;
-- `all tables` = r+v+m, `all sequences` = S, `all routines` = f+a+p.
-- ⚠ `all functions` PROCEDURE'ü ATLAR ve tek tek `revoke execute on function
--   <procedure>` `is not a function` hatası verir — bugün `public`'te
--   procedure/aggregate/matview/foreign table YOKTUR, `all routines` gelecek
--   sigortasıdır.
-- ════════════════════════════════════════════════════════════════════

revoke all privileges on all tables    in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
revoke all privileges on all routines  in schema public from anon, public;


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B2 — anon istisnaları (KAPALI liste — 4 satır)
--   1) `usage on schema public`: sigorta. Şemanın `nspacl`'i zaten `=U`
--      (PUBLIC USAGE) taşır; bekçi sayımına DAHİL DEĞİLDİR.
--   2) `plans` SELECT: fiyatlandırma referansı (G26 D4 kararı,
--      68_g26_erisim_grant.sql:26 pozitif çapası).
--   3) `get_invitation_preview(text)`: `/invite/:token` ön izlemesi kimliksiz
--      çağrılır (06_invite_accept.sql:3-5).
--   4) `role_can(text,text)`: **POLICY İSTİSNASI.** 209 policy'nin ~44'ü
--      `role_can`'i DOĞRUDAN çağırır ve bu policy'lerin rolü `{public}`tir
--      (anon dahil); `storage.objects` üzerindeki 16 policy'nin 13'ü de `public`
--      fonksiyonlarına bağlıdır. Policy ifadesi ÇAĞIRAN ROLÜN ayrıcalıklarıyla
--      değerlendirilir; `anon`'dan EXECUTE alınırsa policy "false" yerine
--      `42501 permission denied for function` ile ÇÖKER (ampirik). Bu istisna
--      İKİ KALICI BEKÇİYLE korunuyor: 61_bulletins_rpc.sql:135 ve
--      62_uyari_sema.sql:560. `anon`'un tablo grant'ı kalktığı için `role_can`
--      tek başına okuma yüzeyi DEĞİLDİR (girdi iki text, çıktı boolean).
-- ════════════════════════════════════════════════════════════════════

grant usage   on schema public to anon;
grant select  on table public.plans to anon;
grant execute on function public.get_invitation_preview(text) to anon;
grant execute on function public.role_can(text, text) to anon;


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B3 — authenticated: tablolarda YALNIZ SELECT
-- SELECT'e DOKUNULMAZ (kolon-seviyesi SELECT maskeleri — guardians 10,
-- payments 8, subscriptions 8, drivers 26, prereg_submissions 31 kolon — bu
-- sayede etkilenmez ve YENİDEN GRANT EDİLMEZ). `truncate/references/trigger/
-- maintain` de alınır: `authenticated` tek ortak roldür → MAINTAIN = kiracılar
-- arası `vacuum full` DoS, TRIGGER = ortak tabloya trigger takma yüzeyi
-- (ampirik: `set local role authenticated; analyze public.children` ve
-- `create trigger … on public.children` GEÇİYORDU).
-- Fonksiyon EXECUTE'una DOKUNULMAZ (mevcut üçlü-revoke sözleşmesi geçerli).
-- ════════════════════════════════════════════════════════════════════

revoke insert, update, delete, truncate, references, trigger, maintain
  on all tables in schema public from authenticated;

revoke usage, select, update on all sequences in schema public from authenticated;

-- Hic hakki olmamasi gereken iki tablo. ⚠ Bugun ikisinde de authenticated'in
-- tablo-seviyesi SELECT'i ZATEN YOKTUR (olculdu: G40 oncesi bekci 95'in
-- 10 numarali assert'i yesil) — bu iki satir IDEMPOTENT SIGORTADIR, davranis
-- degistirmez; tablolar yeniden yaratilirsa default ACL'in geri vermesini onler.
revoke select on table public.mfa_recovery_codes, public.purge_queue from authenticated;

-- ── Yazma izin listesi (11 kalem — ürün kanıtlı, koda karşı doğrulandı:
--    frontend'de `.upsert()` YOK; `userClient` ile yazan Edge Function YOK) ──
-- attendance/daily_reports: save_attendance(jsonb) ve save_daily_reports(jsonb)
--   SECURITY INVOKER'dır (20260808150000:2147-2150).
grant insert, update         on table public.attendance             to authenticated;
grant insert, update         on table public.daily_reports          to authenticated;
-- features/announcements/api.ts:102,122 · :213,236
grant insert, update         on table public.announcements          to authenticated;
grant insert, delete         on table public.announcement_templates to authenticated;
-- features/calendar/api.ts:117,135,151
grant insert, update, delete on table public.events                 to authenticated;
-- features/classes/api.ts:172,196,225 · :239,249
grant insert, update         on table public.classes                to authenticated;
grant insert, delete         on table public.class_teachers         to authenticated;
-- features/locations/api.ts:103,116,132 · :155,162
grant insert, update         on table public.locations              to authenticated;
grant insert, delete         on table public.user_locations         to authenticated;

-- ⚠ SIRA: aşağıdaki İKİ kolon grant'ı yukarıdaki toptan revoke'tan SONRA
--   gelmek ZORUNDADIR (toptan revoke kolon `attacl` girdilerini de siler).
-- organizations: G38 kolon kilidi (20260828200000:200-202) burada YENİDEN kurulur —
--   yazılabilir küme istemcinin BUGÜN yazdığı tek kümedir
--   (features/settings/api.ts:60-63 + :118). status/slug/timezone istemciden
--   yazılamaz; status'u yazan tek DEFINER yol admin_set_org_status'tur.
grant update (name, phone, address, city, logo_url) on table public.organizations to authenticated;
-- profiles: G40 ile tablo-seviyesinden KOLON-seviyesine DARALTILIR
--   (features/settings/api.ts:74 yalnız full_name yazar). is_platform_admin'in
--   ikinci savunma katmanı protect_platform_admin_flag trigger'ıdır.
grant update (full_name) on table public.profiles to authenticated;


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B4 — service_role nokta atışı (5 RPC-içi yardımcı)
-- Beşi de yalnız başka RPC'lerin içinden çağrılan yardımcılardır; mevcut
-- migration'lar üçlü revoke yazmış ama `service_role`'ü kapsamamış, default ACL
-- EXECUTE bırakmıştı. Testleri DEĞİŞMEZ (16_kura_shuffle.sql:125,
-- 19_effective_features.sql:145, 64_uyari_rpc.sql:216-218) — bu satır onları
-- KIRMIZIDAN YEŞİLE çevirir.
-- Not: `lottery_shuffle` SECURITY INVOKER'dır (DEFINER değil).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function
  public.lottery_shuffle(uuid[], bytea),
  public.effective_feature(uuid, text),
  public.cancel_attendance_alert(jsonb),
  public.save_alert_rules(jsonb),
  public.save_alert_template(jsonb)
  from service_role;


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B5 — sigorta grant'ları (idempotent; imzalar pg_proc'tan doğrulandı)
--
-- (a) `revoke … on all routines … from public` 22 fonksiyondan PUBLIC EXECUTE'u
--     alır. Bunların İKİSİ gerçek RPC'dir ve bugün `authenticated`'a DOĞRUDAN
--     grant'ları ZATEN VARDIR — aşağıdaki iki satır bugün no-op'tur, ileriye
--     dönük açık-yazım sigortasıdır. Kalan 20 trigger/yardımcı fonksiyon
--     `postgres` sahipliğiyle çalışmaya devam eder: **trigger ateşlemesi EXECUTE
--     grant'ı GEREKTİRMEZ** (ampirik: EXECUTE'u tamamen alınmış `set_updated_at`
--     trigger olarak çalıştı).
--
-- (b) ⚠ POLICY'DEN ÇAĞRILAN FONKSİYONLAR İSTİSNADIR — trigger'ın aksine policy
--     ifadesi çağıran rolün ayrıcalıklarıyla değerlendirilir ve EXECUTE
--     DENETLENİR (ampirik: `role_can` EXECUTE'u alınınca `authenticated`
--     sorgusu `permission denied for function role_can` aldı). Aşağıdaki 11
--     fonksiyonda `authenticated` DOĞRUDAN EXECUTE'u KİLİTLİDİR, asla revoke
--     edilmez ve yeniden yaratılırlarsa AÇIKÇA yeniden grant edilir. Kaç
--     tabloda kullanıldıkları: role_can 56 · current_role 61 · current_org_ids
--     30 · current_location_ids 28 · current_guardian_child_ids 19 ·
--     current_teacher_child_ids 11 · current_teacher_class_ids 9 ·
--     user_can_access_location 1 · mfa_dogrulanmis_faktor_var 70
--     (mfa_aal2_kapisi) · destek_yazma_engelli 1 · guardian_sees_class_on 2.
--     Bekçi 95'in 25 numaralı assert'i (spec §4.2 iddia grubu 8) bu listeyi kilitler.
--     `current_role` REZERVE SÖZCÜKTÜR → `public."current_role"(uuid)`.
-- ════════════════════════════════════════════════════════════════════

grant execute on function public.accounting_children_list(uuid)             to authenticated;
grant execute on function public.get_org_health_roster(uuid, uuid)          to authenticated;

grant execute on function public.role_can(text, text)                       to authenticated;
grant execute on function public."current_role"(uuid)                       to authenticated;
grant execute on function public.current_org_ids()                          to authenticated;
grant execute on function public.current_location_ids(uuid)                 to authenticated;
grant execute on function public.current_guardian_child_ids()               to authenticated;
grant execute on function public.current_teacher_child_ids()                to authenticated;
grant execute on function public.current_teacher_class_ids()                to authenticated;
grant execute on function public.user_can_access_location(uuid, uuid, uuid) to authenticated;
grant execute on function public.mfa_dogrulanmis_faktor_var()               to authenticated;
grant execute on function public.destek_yazma_engelli()                     to authenticated;
grant execute on function public.guardian_sees_class_on(uuid, date)         to authenticated;
```

**İmza doğrulaması (bu plan yazılırken koşuldu — çıktı AYNEN):**

```
$ docker exec supabase_db_anaokulu psql -U postgres -d postgres -A -t -c \
  "select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace='public'::regnamespace and p.proname in
    ('accounting_children_list','get_org_health_roster','role_can','current_role',
     'current_org_ids','current_location_ids','current_guardian_child_ids',
     'current_teacher_child_ids','current_teacher_class_ids','user_can_access_location',
     'mfa_dogrulanmis_faktor_var','destek_yazma_engelli','guardian_sees_class_on')
    order by 1;"
"current_role"(uuid)
accounting_children_list(uuid)
current_guardian_child_ids()
current_location_ids(uuid)
current_org_ids()
current_teacher_child_ids()
current_teacher_class_ids()
destek_yazma_engelli()
get_org_health_roster(uuid,uuid)
guardian_sees_class_on(uuid,date)
mfa_dogrulanmis_faktor_var()
role_can(text,text)
user_can_access_location(uuid,uuid,uuid)
```

⚠ `user_can_access_location` imzası `(uuid, uuid, uuid)`'dir — `pg_proc`tan doğrulandı.
(Spec §2.3'teki `(1)` argüman sayısı DEĞİL, fonksiyonun kaç tabloda kullanıldığıdır;
spec'te hata yoktur.) `current_role` rezerve sözcük olduğu için çift tırnak zorunludur.

---

### Bekçi 95 — tam dosya

**Dosya:** `supabase/tests/database/95_g40_grant_paritesi.sql` · **plan(32)**

```sql
-- G40 Task 1 (docs/plans/40-grant-paritesi.md) — kalıcı ACL bekçisi.
-- Kaynak migration: 20260828260000_g40_grant_paritesi.sql.
-- Spec §4.2 (9 iddia grubu) + §9 (kabul kriterleri).
--
-- Dosya numarasi 95: 92-94 araligi G41+ (AP5) icin bilincli olarak bos birakildi;
-- ACL bekcileri 95+ blogunda toplanir (spec §4.2 dosya adi).
--
-- GRUP ↔ ASSERT eslemesi (disaridan atif "assert #N" bicimiyle yapilir; spec
-- §4.2'nin iddia GRUBU numarasi parantez icinde verilir):
--   G1=#1..#4 · G2=#5,#6,#7 · G3=#8..#13 · G4=#14..#18 · G5=#19,#20 ·
--   G6=#21,#22 · G7=#23,#24 · G8=#25,#26 · C1 kaydi=#27 · G9=#28..#32
--
-- ⚠ Katman A YALNIZ `for role postgres` icin yazilabilir; `supabase_admin` sahipli
--   pg_default_acl girdileri (public semasinda UCU DE MEVCUTTUR ve anon/authenticated
--   tam hak tasir) postgres tarafindan DEGISTIRILEMEZ. Bu yuzden Katman A'nin tek
--   on kosulu "public'te supabase_admin sahipli nesne YOK"tur; asagidaki iki assert
--   (#3, #4) o on kosulu KALICI olarak kilitler (spec §2.4 + §7 sahiplik prob'u).
--
-- ⚠ NEDEN pgTAP'ın `function_privs_are`/`table_privs_are` KULLANILMADI:
--   ikisi de ETKİN yetkiyi ölçer (`has_*_privilege`) ve PUBLIC / doğrudan grant
--   / rol üyeliği ayrımını YAPAMAZ. Bu bekçi `aclexplode` + `pg_default_acl`
--   üzerinden KÜME EŞİTLİĞİ kurar; `anon` ve `PUBLIC` iddiaları ayrıca
--   `has_*_privilege` ile ÇİFT ÖLÇÜLÜR (grup içi "cift olcum" assert'leri).
--
-- ⚠ NULL-GÜVENLİ KALIP — BAĞLAYICI: `aclexplode(NULL)` SIFIR satır döner, ama
--   NULL `proacl`/`relacl` "hiç grant yok" DEĞİL "hard-wired varsayılan"
--   demektir ve fonksiyonlarda o varsayılan PUBLIC EXECUTE'tur. Bu yüzden her
--   sorguda `coalesce(p.proacl, acldefault('f'::"char", p.proowner))` /
--   `coalesce(c.relacl, acldefault((case when c.relkind='S' then 's' else 'r'
--   end)::"char", c.relowner))` kullanılır. `"char"` cast'ı `case … end` ifadesinde
--   ZORUNLUDUR (o ifade `text` döner; tek overload `acldefault("char", oid)`'dir).
--   Düz literalde (`acldefault('f', …)`) cast'sız da çalışır; tutarlılık için her
--   yerde yazılır.
--
-- ⚠ KÖR-TARAMA SİGORTALARI (K4 kuralı): katalog tarayan her assert'in yanında
--   taranan kümenin BOŞ OLMADIĞINI kanıtlayan bir eş assert vardır
--   (assert #2, #20, #22, #24) — "vakumsal doğru" yeşil üretilemez.
--
-- ⚠ GRUP 9 (Katman A hassasiyet kanıtı) `public` şemasında GEÇİCİ tablo/
--   sequence/fonksiyon YARATIR. Dosya `begin; … rollback;` sarmalı olduğu için
--   kalıcı şemaya sızmaz; yine de blok sonunda açıkça DROP edilir. Grup 9
--   dosyanın SONUNDA olmak ZORUNDADIR: yeni fonksiyon PUBLIC EXECUTE ile
--   doğduğu için daha önce gelseydi assert #14'ü (spec §4.2 iddia grubu 4) kırardı.
--
-- Kalıp/stil emsali: 90_g38_destek_oturumu.sql (assert adları ASCII Türkçe,
-- sağ kenarda `-- N` numaralandırması), 68_g26_erisim_grant.sql (K4 beyanı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- ════════════════════════════════════════════════════════════════════
-- GRUP 1 — pg_default_acl (Katman A'nin katalog kaniti)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_default_acl d, aclexplode(d.defaclacl) a
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace
      and a.grantee in ('anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'default ACL: pg_default_acl(postgres, public) r/f/S girdilerinde anon/authenticated grantee YOK');   -- 1

select is(
  (select count(*)::int
     from pg_default_acl d
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace),
  3,
  'kor-tarama sigortasi: pg_default_acl(postgres, public) r/f/S ucu de VAR (bos kumeden gecmiyor)');    -- 2

select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f','S')
      and pg_get_userbyid(c.relowner) <> 'postgres'),
  0,
  'Katman A on kosulu: public semasindaki TUM tablo/view/sequence in sahibi postgres (supabase_admin sahipli nesne YOK)'); -- 3

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and pg_get_userbyid(p.proowner) <> 'postgres'),
  0,
  'Katman A on kosulu: public semasindaki TUM fonksiyonlarin sahibi postgres');                        -- 4

-- ════════════════════════════════════════════════════════════════════
-- GRUP 2 — anon: public semasinda TEK hak = plans SELECT
-- ════════════════════════════════════════════════════════════════════
select is(
  (select coalesce(string_agg(c.relname || ':' || a.privilege_type, ', '
                              order by c.relname, a.privilege_type), '(bos)')
     from pg_class c,
          aclexplode(coalesce(c.relacl,
                     acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner))) a
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f','S')
      and a.grantee = 'anon'::regrole::oid),
  'plans:SELECT',
  'anon: public semasindaki TUM TABLO-SEVIYESI tablo/view/sequence haklari TAM OLARAK {plans SELECT} (kolon-seviyesi: assert #9)'); -- 5

select is(
  has_table_privilege('anon', 'public.plans', 'SELECT'),
  true,
  'cift olcum (pozitif): anon plans SELECT edebilir - fiyatlandirma yuzeyi ACIK kalir');                -- 6

select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f')
      and c.relname <> 'plans'
      and (has_table_privilege('anon', c.oid, 'SELECT')
        or has_table_privilege('anon', c.oid, 'INSERT')
        or has_table_privilege('anon', c.oid, 'UPDATE')
        or has_table_privilege('anon', c.oid, 'DELETE'))),
  0,
  'cift olcum (negatif): plans disinda anon in ETKIN tablo hakki tasidigi tablo YOK');                  -- 7

-- ════════════════════════════════════════════════════════════════════
-- GRUP 3 — authenticated: yalniz SELECT + 11 kalemlik yazma izin listesi
-- ════════════════════════════════════════════════════════════════════
select is(
  (select coalesce(string_agg(t.satir, ' | ' order by t.satir), '(bos)')
     from (select c.relname || ':' || string_agg(a.privilege_type, ',' order by a.privilege_type) as satir
             from pg_class c,
                  aclexplode(coalesce(c.relacl, acldefault('r'::"char", c.relowner))) a
            where c.relnamespace = 'public'::regnamespace
              and c.relkind in ('r','p','v','m','f')
              and a.grantee = 'authenticated'::regrole::oid
              and a.privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
            group by c.relname) t),
  'announcement_templates:DELETE,INSERT | announcements:INSERT,UPDATE | attendance:INSERT,UPDATE | class_teachers:DELETE,INSERT | classes:INSERT,UPDATE | daily_reports:INSERT,UPDATE | events:DELETE,INSERT,UPDATE | locations:INSERT,UPDATE | user_locations:DELETE,INSERT',
  'authenticated: tablo-seviyesi yazma haklari TAM OLARAK 9 kalemlik izin listesi');                    -- 8

select is(
  (select coalesce(string_agg(c.relname || ':' || att.attname || ':' || a.grantee::regrole::text
                              || ':' || a.privilege_type, ', '
                              order by c.relname, att.attname, a.grantee::regrole::text, a.privilege_type), '(bos)')
     from pg_attribute att
     join pg_class c on c.oid = att.attrelid,
          aclexplode(att.attacl) a
    where c.relnamespace = 'public'::regnamespace
      and att.attacl is not null
      -- anon/PUBLIC icin HER ayricalik turu (SELECT DAHIL) taranir: kolon-seviyesi
      -- SELECT grant'i assert #5 (relacl) ve assert #7 (has_table_privilege) tarafindan
      -- GORULMEZ; kapali liste iddiasinin tek kapisi burasidir.
      and ((a.grantee in (0, 'anon'::regrole::oid))
        or (a.grantee = 'authenticated'::regrole::oid
            and a.privilege_type in ('INSERT','UPDATE','DELETE','REFERENCES')))),
  'organizations:address:authenticated:UPDATE, organizations:city:authenticated:UPDATE, organizations:logo_url:authenticated:UPDATE, organizations:name:authenticated:UPDATE, organizations:phone:authenticated:UPDATE, profiles:full_name:authenticated:UPDATE',
  'kolon-seviyesi yazma: anon/PUBLIC HIC yok (SELECT DAHIL); authenticated TAM OLARAK organizations(5) + profiles(full_name)'); -- 9

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '(bos)')
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f')
      and not has_table_privilege('authenticated', c.oid, 'SELECT')),
  'drivers, guardians, mfa_recovery_codes, payments, prereg_submissions, purge_queue, subscriptions',
  'authenticated: tablo-seviyesi SELECT i OLMAYAN 7 tablo (5 kolon-maskeli + 2 tamamen kapali)');       -- 10

select is(
  has_table_privilege('authenticated', 'public.children', 'INSERT'),
  false,
  'cift olcum (negatif): authenticated children a DOGRUDAN INSERT edemez (yol yalniz DEFINER RPC)');    -- 11

select is(
  has_column_privilege('authenticated', 'public.organizations', 'status', 'UPDATE'),
  false,
  'cift olcum (kolon kilidi): authenticated organizations.status u YAZAMAZ (G38 kilidi korundu)');      -- 12

select is(
  has_column_privilege('authenticated', 'public.organizations', 'name', 'UPDATE'),
  true,
  'cift olcum (kolon kilidi pozitif esi): authenticated organizations.name i YAZABILIR (kunye)');       -- 13

-- ════════════════════════════════════════════════════════════════════
-- GRUP 4 — fonksiyon EXECUTE: PUBLIC 0 + anon TAM OLARAK 2
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 0
      and a.privilege_type = 'EXECUTE'),
  0,
  'PUBLIC sozde-rolu: public semasinda EXECUTE tasiyan fonksiyon YOK (NULL proacl DAHIL)');             -- 14

select is(
  (select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text), '(bos)')
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 'anon'::regrole::oid
      and a.privilege_type = 'EXECUTE'),
  'get_invitation_preview(text), role_can(text,text)',
  'anon: DOGRUDAN EXECUTE TAM OLARAK iki fonksiyonda (davet on izlemesi + policy fonksiyonu)');         -- 15

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and has_function_privilege('anon', p.oid, 'EXECUTE')),
  2,
  'cift olcum: anon in ETKIN EXECUTE tasidigi public fonksiyon sayisi = 2');                            -- 16

select is(
  has_function_privilege('anon', 'public.role_can(text,text)', 'EXECUTE'),
  true,
  'cift olcum (ISTISNA): anon role_can i cagirabilir - ~44 policy dogrudan cagirir, aksi halde 42501'); -- 17

select is(
  has_function_privilege('anon', 'public.save_daily_reports(jsonb)', 'EXECUTE'),
  false,
  'cift olcum (negatif): anon save_daily_reports i CAGIRAMAZ (56 sizintili fonksiyon kapandi)');        -- 18

-- ════════════════════════════════════════════════════════════════════
-- GRUP 5 — sequence: anon/authenticated/PUBLIC sifir hak
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_class c,
          aclexplode(coalesce(c.relacl, acldefault('s'::"char", c.relowner))) a
    where c.relnamespace = 'public'::regnamespace
      and c.relkind = 'S'
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'sequence: public semasindaki sequence larda anon/authenticated/PUBLIC hakki YOK');                   -- 19

select cmp_ok(
  (select count(*)::int from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'),
  '>', 0,
  'kor-tarama sigortasi: public semasinda en az bir sequence VAR (bos kumeden gecmiyor)');              -- 20

-- ════════════════════════════════════════════════════════════════════
-- GRUP 6 — service_role nokta atisi (5 RPC-ici yardimci)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.oid::regprocedure::text in ('lottery_shuffle(uuid[],bytea)','effective_feature(uuid,text)',
                                        'cancel_attendance_alert(jsonb)','save_alert_rules(jsonb)',
                                        'save_alert_template(jsonb)')
      and has_function_privilege('service_role', p.oid, 'EXECUTE')),
  0,
  'service_role: 5 RPC-ici yardimcinin HICBIRINDE EXECUTE yok (dar durus)');                            -- 21

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.oid::regprocedure::text in ('lottery_shuffle(uuid[],bytea)','effective_feature(uuid,text)',
                                        'cancel_attendance_alert(jsonb)','save_alert_rules(jsonb)',
                                        'save_alert_template(jsonb)')),
  5,
  'kor-tarama sigortasi: 5 yardimci fonksiyonun BESI DE var (imza degisirse bu assert kirmizi doner)'); -- 22

-- ════════════════════════════════════════════════════════════════════
-- GRUP 7 — TRUNCATE regresyonu (G26 bekcisinin ACL ikizi)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p')
      and (has_table_privilege('anon', c.oid, 'TRUNCATE')
        or has_table_privilege('authenticated', c.oid, 'TRUNCATE'))),
  0,
  'TRUNCATE: hicbir public tabloda anon/authenticated TRUNCATE hakki YOK');                             -- 23

select cmp_ok(
  (select count(*)::int from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')),
  '>', 0,
  'kor-tarama sigortasi: public semasinda en az bir tablo VAR (assert #23 bos kumeden gecmiyor)');      -- 24

-- ════════════════════════════════════════════════════════════════════
-- GRUP 8 — policy fonksiyonlari: authenticated DOGRUDAN EXECUTE kilidi
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 'authenticated'::regrole::oid
      and a.privilege_type = 'EXECUTE'
      and p.oid::regprocedure::text in ('role_can(text,text)','"current_role"(uuid)','current_org_ids()',
                                        'current_location_ids(uuid)','current_guardian_child_ids()',
                                        'current_teacher_child_ids()','current_teacher_class_ids()',
                                        'user_can_access_location(uuid,uuid,uuid)',
                                        'mfa_dogrulanmis_faktor_var()','destek_yazma_engelli()',
                                        'guardian_sees_class_on(uuid,date)')),
  11,
  'policy fonksiyonlari: 11 in de authenticated DOGRUDAN EXECUTE u VAR (209 policy bu grantla ayakta)'); -- 25

select is(
  has_function_privilege('authenticated', 'public.mfa_dogrulanmis_faktor_var()', 'EXECUTE'),
  true,
  'cift olcum: authenticated mfa_dogrulanmis_faktor_var i cagirabilir (70 tabloda mfa_aal2_kapisi)');   -- 26

-- ════════════════════════════════════════════════════════════════════
-- C1 KAYDI — storage {public} policy zincirinin bilincli kenar durumu
-- (inceleme A-C1; teknik-mimari.md §4.6). storage.objects uzerindeki 13
-- {public} rollu policy yalniz role_can'e DEGIL, asagidaki dort public
-- fonksiyonuna da baglidir; bunlar anon'dan alindigi icin anon'un
-- storage.objects sorgusu "bos kume" yerine 42501 ile COKER. Bugun
-- uygulamada anon'un storage sorgusu YOKTUR (getPublicUrl istemci-taraflidir)
-- — bu assert o kabulun KALICI kaydidir; deger 0 degilse istisna genisletilmis
-- demektir ve §4.6 metni ile kabul kriteri (anon EXECUTE = 2) guncellenmelidir.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.oid::regprocedure::text in ('"current_role"(uuid)','current_org_ids()',
                                        'current_teacher_child_ids()','current_guardian_child_ids()')
      and has_function_privilege('anon', p.oid, 'EXECUTE')),
  0,
  'C1 KAYDI: storage {public} policy fonksiyonlari anon a KAPALI - anon in storage.objects sorgusu 42501 ile coker (bilincli; teknik-mimari.md §4.6)'); -- 27

-- ════════════════════════════════════════════════════════════════════
-- GRUP 9 — Katman A hassasiyet kaniti (gecici nesneler; rollback ile silinir)
-- ════════════════════════════════════════════════════════════════════
create table public.g40_hassasiyet_tablo (id integer primary key);
create sequence public.g40_hassasiyet_seq;
create function public.g40_hassasiyet_fn() returns integer
  language sql immutable
  set search_path = ''
  as $g40$ select 40 $g40$;

select is(
  (select count(*)::int
     from pg_class c, aclexplode(coalesce(c.relacl, acldefault('r'::"char", c.relowner))) a
    where c.oid = 'public.g40_hassasiyet_tablo'::regclass
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'Katman A: YENI dogan tabloda anon/authenticated/PUBLIC hakki YOK (kimse erisemez dogar)');           -- 28

select is(
  has_table_privilege('authenticated', 'public.g40_hassasiyet_tablo', 'SELECT'),
  false,
  'cift olcum: YENI dogan tabloyu authenticated SELECT EDEMEZ (acik grant zorunlu)');                   -- 29

select is(
  (select count(*)::int
     from pg_class c, aclexplode(coalesce(c.relacl, acldefault('s'::"char", c.relowner))) a
    where c.oid = 'public.g40_hassasiyet_seq'::regclass
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'Katman A: YENI dogan sequence de anon/authenticated/PUBLIC hakki YOK');                              -- 30

select is(
  (select count(*)::int
     from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.oid = 'public.g40_hassasiyet_fn()'::regprocedure
      and a.grantee = 0 and a.privilege_type = 'EXECUTE'),
  1,
  'Katman A NO-OP kaniti: YENI fonksiyon PUBLIC EXECUTE ile dogar (default privileges kaldiramaz)');    -- 31

select is(
  has_function_privilege('anon', 'public.g40_hassasiyet_fn()', 'EXECUTE'),
  true,
  'Katman A NO-OP sonucu: YENI fonksiyonu anon PUBLIC uzerinden cagirir - assert #14 bunu kirmizi yapar'); -- 32

drop function public.g40_hassasiyet_fn();
drop sequence public.g40_hassasiyet_seq;
drop table public.g40_hassasiyet_tablo;

select * from finish();
rollback;
```

**Bu bekçi (son hâliyle) İKİ KEZ koşuldu — 2026-08-27, geri alınmış transaction'da:**
- Migration UYGULANMADAN → `1..32`, **16 `ok` / 16 `not ok`** (Step 5'teki liste).
- Migration UYGULANARAK → `1..32`, **32 `ok` / 0 `not ok`**.
- Koşumdan sonra `pg_class`/`pg_proc`'ta `g40%` nesne **0**, `anon` etkin EXECUTE yine **78**
  (taban) → DB el değmemiş.

---

### ACL sayım sorguları — TEK KAYNAK: Task 3 §S

⚠ **Bu planda ACL sayımının TEK kaynağı Task 3'ün §S bölümüdür**
(`$G40P\sayim.sql`; `$G40P` kısaltmasının açılımı §S başlığındadır). Task 1 Step 3
(migration ÖNCESİ taban) ve Step 22 (migration SONRASI) o dosyayı AYNEN koşar; Task 3 ve
Task 5 de aynı dosyayı koşar. Etiketler her yerde
S1/S1b/S2/S2b/S3/S3b/S4/S5/S6/S7/S8/S9/S10'dur ve rapor tablolarında (Task 3 §4, Task 4 §4,
Task 5 §7.4) AYNI anlamı taşır — **ikinci bir sayım bloğu YAZILMAZ**.

- **SQL tam metni:** Task 3 → `#### §S — ACL sayım sorguları`.
- **Migration ÖNCESİ beklenen değerler:** Task 3 → §Ö tablosunun "Yerel (G39 ucu, migration
  ÖNCESİ)" sütunu (Task 1 Step 3 Expected ile birebir).
- **Migration SONRASI beklenen değerler:** Task 3 Step 17'nin tablosu (Task 1 Step 22
  Expected ile birebir).
- ⚠ S10 (sahiplik) `pg_class`ı relkind SÜZGECİ OLMADAN sayar → yerelde **327** nesne;
  relkind `r,p,v,m,f,S` ile sayılırsa **74** çıkar. Raporlarda **327** kullanılır.

---

### Task 1 tamamlanma ölçütü

- [ ] `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → **Files=91,
      Tests=4223, Failed=0**.
- [ ] `95_g40_grant_paritesi.sql` → 32/32 yeşil; migration geçici olarak geri alınırsa 16 assert
      kırmızıya döner (bekçinin gerçekten ölçtüğünün kanıtı — Step 5 kaydı).
- [ ] Yerel ACL sayımı Step 22 tablosuyla BİREBİR.
- [ ] `61_bulletins_rpc.sql`, `62_uyari_sema.sql`, `68_g26_erisim_grant.sql`, `supabase/config.toml`,
      `.github/workflows/*` **DEĞİŞMEMİŞ** (`git status --porcelain` kanıtı).
- [ ] `apps/web`: vitest 243/4300, lint 0 hata, build başarılı, bundle 231.06/260.00 KB.
- [ ] Tek yerel commit; push YOK; çalışma ağacı temiz.

### Task 1 devri (Task 2-5 için)

1. **Task 2** (CLI pini) bu görevin ürettiği bekçi 95'i CI'da koşturur; pin olmadan bir sonraki
   CLI sıçraması bekçiyi değil, **testlerin ölçtüğü ortamı** değiştirebilir.
2. **Task 3** (yerel doğrulama) §S bloğunu AYNEN koşar; Katman A hassasiyet
   kanıtı için ayrıca elle geçici nesne yaratmasına gerek YOKTUR (bekçi 95'in 28-32 numaralı
   assert'leri kalıcı kanıttır), yalnız çıktıyı rapora taşır.
3. **Task 4** (doküman) şu sayıları bu görevden alır: `plan(32)`, Files=91, Tests=4223, ACL
   önce/sonra tablosu, 22 assert / 10 dosya düzeltmesi (spec §4.1'in "24 / 12" rakamı
   `61`/`62`'yi de sayıyordu — **role_can istisnası yüzünden o ikisi DEĞİŞMEDİ**, kapanış raporunda
   bu fark AÇIKÇA yazılır).
4. **Task 5** (hosted-dev provası) §S bloğunun **S10 sahiplik prob'unu** ZORUNLU
   olarak koşar: hosted'da `supabase_admin` sahipli nesne çıkarsa Katman A o nesneler için
   etkisizdir ve karar spec §3.1'e döner.

### Task 2: CLI pini (3 workflow, 8 çağrı) + CLAUDE.md yerel komut kuralı

**Files:** Modify `.github/workflows/saas-ci.yml` · Modify `.github/workflows/saas-deploy.yml` ·
Modify `.github/workflows/saas-e2e.yml` · Modify `CLAUDE.md`.

**Interfaces**

- **Consumes:**
  - Global Constraints "CLI pini" maddesi: 8 çağrı → `npx -y $SUPABASE_CLI`, her workflow'un
    `jobs.<id>.env` bloğunda `SUPABASE_CLI: supabase@2.116.0`.
  - Task 1'in ürettiği migration dosya adı **yalnız damga sayısı olarak** kullanılır
    (`20260828260000`) — Task 1'in dosyasına DOKUNULMAZ, açılmaz.
  - Task 1'in ürettiği bekçi dosya adı: `supabase/tests/database/95_g40_grant_paritesi.sql`
    (CLAUDE.md metninde atıf olarak geçer).
- **Produces:**
  - `$SUPABASE_CLI` job-env sözleşmesi (Task 4 §12.1/§12.2 doküman satırlarını buna göre
    günceller; Task 3 ve Task 5 yerel/uzak komutları `npx -y supabase@2.116.0 …` yazar).
  - CLAUDE.md'de üç kalıcı kural: (a) damga ucu `20260828260000`, (b) grant modeli kapalıdır
    + üçlü revoke zorunluluğu + bekçi 95 atfı, (c) yerel Supabase komutlarının sürüm pini.
  - **Devir (Task 4'e):** `teknik-mimari.md` içindeki 3 bayat `npx supabase` atfı
    (satır 333 · 4891 · 4908) bu görevde DEĞİŞMEZ — teknik-mimari.md Task 4'ün kapsamındadır.
- **Bu görevde ÇALIŞMAZ:** `npm`/`supabase`/`docker` hiçbir komut; DB'ye dokunulmaz.

**Not (BAĞLAYICI) — satır sonları:** `.github/workflows/saas-ci.yml`, `saas-deploy.yml`,
`saas-e2e.yml`, `CLAUDE.md` ve `teknik-mimari.md` çalışma ağacında **CRLF**'tir
(`git config core.autocrlf = true`; git index'te LF). Bu yüzden **Write DEĞİL Edit kullanılır** —
tüm dosyayı yeniden yazmak sahte bir "her satır değişti" diff'i üretir. Edit'ten önce dosya
Read ile açılır ve `old_string` dosyadan KOPYALANIR (elle yeniden yazılmaz).

**Kapsam dışı (DOKUNMA):** `.github/workflows/saas-deploy.yml:54` `npx netlify deploy …`
(Supabase CLI değildir) · `.github/workflows/saas-e2e.yml:39` `npx playwright install …`
(Supabase CLI değildir) · `docs/plans/*.md` içindeki `npx supabase` atıfları (kapanmış iş
kayıtlarıdır, tarihsel) · `teknik-mimari.md:5618` (§20 Aşama-15 söküm kaydı — "kökten koşar"
cümlesi *yer* hakkındadır, *sürüm* hakkında değil; tarihsel kayıt, DEĞİŞMEZ).

---

#### Adımlar

- [ ] **Step 1 — Temiz ağaçla başla.**
  Run: `cd "e:/Proje/Kayıt" && git status --short && git rev-parse --abbrev-ref HEAD`
  Expected: çıktı BOŞ (Task 1 commit'lendi) ve dal `dev`. Kirli ağaç varsa DUR ve bildir.

- [ ] **Step 2 — Bugünkü 8 çağrının tamamını say (değişiklik öncesi taban).**
  Run: `cd "e:/Proje/Kayıt" && grep -rnF 'npx supabase' .github/workflows/`
  Expected: TAM 8 satır —
  ```
  .github/workflows/saas-ci.yml:51:          npx supabase start
  .github/workflows/saas-ci.yml:52:          npx supabase test db
  .github/workflows/saas-deploy.yml:45:          npx supabase link --project-ref $SUPABASE_PROJECT_REF
  .github/workflows/saas-deploy.yml:46:          npx supabase db push
  .github/workflows/saas-deploy.yml:47:          npx supabase secrets set DEPLOY_SHA=$GITHUB_SHA
  .github/workflows/saas-deploy.yml:48:          npx supabase functions deploy
  .github/workflows/saas-e2e.yml:44:        run: npx supabase start
  .github/workflows/saas-e2e.yml:51:          npx supabase status -o env > /tmp/supabase-status.env
  ```
  8'den farklı bir sayı gelirse DUR: dosyalar plan yazıldıktan sonra değişmiştir.

- [ ] **Step 3 — `saas-ci.yml`: `jobs.ci.env` bloğunu ekle.**
  Dosya: `.github/workflows/saas-ci.yml` (blok METİNLE bulunur; yön göstergesi satır 26-27).
  **ESKİ (birebir):**
  ```yaml
    if: github.event_name == 'push' || github.event.pull_request.draft == false
    defaults:
      run: { working-directory: apps/web }
  ```
  **YENİ (birebir):**
  ```yaml
    if: github.event_name == 'push' || github.event.pull_request.draft == false
    # G40 — Supabase CLI SÜRÜM PİNİ (tek kaynak; saas-deploy.yml + saas-e2e.yml
    # ile AYNI sürüm yazılır). 2026-08-26'da pin'siz `npx supabase` 2.114.0 →
    # 2.116.0'a atladı; 2.116.0 `api.auto_expose_new_tables` varsayılanını
    # true'ya çevirip yerel/CI yığınının Data API ayrıcalık davranışını
    # değiştirdi (28 pgTAP dosyası kırmızıya döndü). Yükseltme artık bilinçli
    # tek commit'tir. Ayrıntı: teknik-mimari.md §4.6, docs/audit/40-grant-paritesi.md.
    env:
      SUPABASE_CLI: supabase@2.116.0
    defaults:
      run: { working-directory: apps/web }
  ```
  Girinti: `env:` tam **4 boşluk** (kardeşleri `runs-on:`/`timeout-minutes:`/`if:`/`defaults:`/
  `steps:` ile aynı sütun); `SUPABASE_CLI:` tam **6 boşluk**.

- [ ] **Step 4 — `saas-ci.yml`: pgTAP adımının iki çağrısını pinle.**
  Dosya: `.github/workflows/saas-ci.yml` (blok METİNLE bulunur; yön göstergesi satır 48-52).
  **ESKİ (birebir):**
  ```yaml
      - name: Supabase pgTAP (kiracı izolasyonu)
        working-directory: .
        run: |
          npx supabase start
          npx supabase test db
  ```
  **YENİ (birebir):**
  ```yaml
      - name: Supabase pgTAP (kiracı izolasyonu)
        working-directory: .
        run: |
          npx -y $SUPABASE_CLI start
          npx -y $SUPABASE_CLI test db
  ```

- [ ] **Step 5 — `saas-deploy.yml`: `jobs.deploy.env` bloğunu ekle.**
  Dosya: `.github/workflows/saas-deploy.yml` (blok METİNLE bulunur; yön göstergesi satır 12-13).
  **ESKİ (birebir):**
  ```yaml
    environment: production
    steps:
  ```
  **YENİ (birebir):**
  ```yaml
    environment: production
    # G40 — Supabase CLI SÜRÜM PİNİ (tek kaynak; saas-ci.yml + saas-e2e.yml ile
    # AYNI sürüm). ⚠ Aşağıdaki "Supabase migrations + functions" adımının KENDİ
    # `env:` bloğu vardır (ACCESS_TOKEN/PROJECT_REF/DB_PASSWORD): adım düzeyi
    # `env:` job düzeyini SİLMEZ, BİRLEŞTİRİR — $SUPABASE_CLI o adımda da
    # görünür, adımın env bloğuna ek satır GEREKMEZ.
    env:
      SUPABASE_CLI: supabase@2.116.0
    steps:
  ```
  Girinti: `env:` tam **4 boşluk** (kardeşleri `runs-on:`/`timeout-minutes:`/`environment:`/
  `steps:`); `SUPABASE_CLI:` tam **6 boşluk**.

- [ ] **Step 6 — `saas-deploy.yml`: dört çağrıyı pinle.**
  Dosya: `.github/workflows/saas-deploy.yml` (blok METİNLE bulunur; yön göstergesi satır 43-48).
  **ESKİ (birebir):**
  ```yaml
      - name: Supabase migrations + functions
        run: |
          npx supabase link --project-ref $SUPABASE_PROJECT_REF
          npx supabase db push
          npx supabase secrets set DEPLOY_SHA=$GITHUB_SHA
          npx supabase functions deploy
  ```
  **YENİ (birebir):**
  ```yaml
      - name: Supabase migrations + functions
        run: |
          npx -y $SUPABASE_CLI link --project-ref $SUPABASE_PROJECT_REF
          npx -y $SUPABASE_CLI db push
          npx -y $SUPABASE_CLI secrets set DEPLOY_SHA=$GITHUB_SHA
          npx -y $SUPABASE_CLI functions deploy
  ```
  ⚠ `secrets set` satırı DAHİLDİR (spec §5 / inceleme B-I5: pin'siz kalan tek çağrı işin
  amacını boşa çıkarır). Adımın altındaki `env:` bloğu (satır 49-52) **DEĞİŞMEZ**.

- [ ] **Step 7 — `saas-e2e.yml`: `jobs.e2e.env` bloğunu ekle.**
  Dosya: `.github/workflows/saas-e2e.yml` (blok METİNLE bulunur; yön göstergesi satır 17-19).
  **ESKİ (birebir):**
  ```yaml
    timeout-minutes: 25
    defaults:
      run: { working-directory: apps/web }
  ```
  **YENİ (birebir):**
  ```yaml
    timeout-minutes: 25
    # G40 — Supabase CLI SÜRÜM PİNİ (tek kaynak; saas-ci.yml + saas-deploy.yml
    # ile AYNI sürüm). Bu iş elle tetiklenir; pin'siz koşarsa E2E, CI'nınkinden
    # FARKLI bir yerel yığın sürümüyle çalışabilirdi.
    env:
      SUPABASE_CLI: supabase@2.116.0
    defaults:
      run: { working-directory: apps/web }
  ```

- [ ] **Step 8 — `saas-e2e.yml`: "Supabase local stack" çağrısını pinle.**
  Dosya: `.github/workflows/saas-e2e.yml` (blok METİNLE bulunur; yön göstergesi satır 42-44).
  **ESKİ (birebir):**
  ```yaml
      - name: Supabase local stack
        working-directory: .
        run: npx supabase start
  ```
  **YENİ (birebir):**
  ```yaml
      - name: Supabase local stack
        working-directory: .
        run: npx -y $SUPABASE_CLI start
  ```

- [ ] **Step 9 — `saas-e2e.yml`: `.env` üretme adımındaki `status` çağrısını pinle.**
  Dosya: `.github/workflows/saas-e2e.yml` (blok METİNLE bulunur; yön göstergesi satır 48-53).
  **ESKİ (birebir):**
  ```yaml
      - name: apps/web/.env üret
        working-directory: .
        run: |
          npx supabase status -o env > /tmp/supabase-status.env
          API_URL=$(grep '^API_URL=' /tmp/supabase-status.env | cut -d'"' -f2)
          ANON_KEY=$(grep '^ANON_KEY=' /tmp/supabase-status.env | cut -d'"' -f2)
  ```
  **YENİ (birebir):**
  ```yaml
      - name: apps/web/.env üret
        working-directory: .
        run: |
          npx -y $SUPABASE_CLI status -o env > /tmp/supabase-status.env
          API_URL=$(grep '^API_URL=' /tmp/supabase-status.env | cut -d'"' -f2)
          ANON_KEY=$(grep '^ANON_KEY=' /tmp/supabase-status.env | cut -d'"' -f2)
  ```

- [ ] **Step 10 — Pin doğrulaması: pin'siz çağrı kalmadı.**
  Run: `cd "e:/Proje/Kayıt" && grep -rnE '^\s*(- )?(run: )?npx supabase ' .github/workflows/ ; echo "cikis=$?"`
  Expected: hiç satır YOK, `cikis=1` (grep eşleşme bulamadı).
  ⚠ Düz `grep -rnF 'npx supabase'` KULLANILMAZ: Step 3'te `saas-ci.yml`'e eklenen G40 yorumu
  ("pin'siz `npx supabase` 2.114.0 → 2.116.0'a atladı") bu dizeyi METİN olarak taşır ve düz
  grep her zaman 1 satır bulur. Yukarıdaki desen yalnız KOMUT satırlarını arar.
  Ek kontrol: `grep -rn 'npx supabase' .github/workflows/` → **tam 1 satır**, saas-ci.yml'deki
  yorum satırı (komut DEĞİL).

- [ ] **Step 11 — Pin doğrulaması: 8 pinli çağrı ve 3 job-env satırı.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && grep -rcF 'npx -y $SUPABASE_CLI' .github/workflows/ && \
  grep -rnF 'SUPABASE_CLI: supabase@2.116.0' .github/workflows/
  ```
  Expected:
  ```
  .github/workflows/saas-ci.yml:2
  .github/workflows/saas-deploy.yml:4
  .github/workflows/saas-e2e.yml:2
  .github/workflows/saas-ci.yml:<satır>:      SUPABASE_CLI: supabase@2.116.0
  .github/workflows/saas-deploy.yml:<satır>:      SUPABASE_CLI: supabase@2.116.0
  .github/workflows/saas-e2e.yml:<satır>:      SUPABASE_CLI: supabase@2.116.0
  ```
  Toplam 2+4+2 = **8**; env satırı **3** ve üçünde de sürüm AYNI.

- [ ] **Step 12 — YAML sağlık kontrolü (yeni paket KULLANILMADAN).**
  ⚠ **Dürüst sınır:** bu makinede YAML çözümleyici YOKTUR — `python -c "import yaml"` ve
  `python3` başarısız (PyYAML kurulu değil), `apps/web/node_modules` içinde ne `yaml` ne
  `js-yaml` çözümleniyor (ikisi de `require` ile denendi, ikisi de bulunamadı). `npx -y
  js-yaml`/`npx -y yaml-lint` **yeni paket indirir** ve bu görevde YASAKTIR. `node -e` ile
  `JSON.parse` YAML'i çözemez, sahte güven verir. Bu yüzden doğrulama iki gerçek adımdır:

  **(a) Girinti sütunu denetimi (yapısal, bağımlılıksız).** Tek gerçekçi YAML kırılma
  biçimi, eklenen `env:` bloğunun yanlış sütuna düşmesidir; bunu düz `grep` yakalar.
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && for f in .github/workflows/saas-ci.yml .github/workflows/saas-deploy.yml .github/workflows/saas-e2e.yml; do
    echo "== $f"; grep -nE '^    [A-Za-z_-]+:' "$f"; echo "-- 6 bosluk --"; grep -nE '^      SUPABASE_CLI: ' "$f"; done
  ```
  Expected: her dosyada `env:` satırı, o dosyanın diğer 4-boşluklu job anahtarlarıyla
  (`runs-on:`, `timeout-minutes:`, `if:`/`environment:`, `defaults:`, `steps:`) **aynı
  listede** görünür; `SUPABASE_CLI:` satırı 6-boşluk denetiminde **tam 1 kez** çıkar.
  (`saas-ci.yml`'de `on:` bloğunun `branches:`/`paths-ignore:` satırları da 4 boşluktadır —
  bunlar beklenen gürültüdür, `jobs:` bloğunun ÜSTÜNDE kalırlar.)

  **(b) Görsel diff denetimi.**
  Run: `cd "e:/Proje/Kayıt" && git diff -- .github/workflows/`
  Expected: yalnız 3 dosya; eklenen satırlar yukarıdaki YENİ bloklarla birebir; sekme
  karakteri YOK (YAML sekme kabul etmez), satır sonları değişmemiş.

  **(c) Nihai otorite — ertelenmiştir, dürüstçe kaydedilir.** Bir YAML dosyasının gerçek
  geçerliliğini bu repoda yalnız GitHub Actions'ın kendi çözümleyicisi kanıtlar; kanıt
  ancak `dev`'e push edildiğinde oluşur ve **push G40 kapsamında DEĞİLDİR** (Global
  Constraints "Commit"; push aşama kapanışında / kullanıcı talebiyle). Bu sınır Task 4'ün
  kapanış raporunda §6 "devir" kalemi olarak yazılır: *"3 workflow'un YAML geçerliliği
  yerelde çözümleyici olmadan kanıtlanamadı; ilk `dev` push'unda Actions'ın workflow'u
  parse edip koşması bu kanıtı üretecek."*

- [ ] **Step 13 — CLAUDE.md: grant kuralı + yerel CLI pini + damga ucu.**
  Dosya: `CLAUDE.md` (blok METİNLE bulunur; yön göstergesi satır 106-109, `### Kod` bölümü).
  **ESKİ (birebir — 4 satır):**
  ```markdown
  - Yeni tablo oluşturduğunda RLS'i (Row Level Security — satır bazlı erişim
    kontrolü) mutlaka aç ve varsayılanı "kimse erişemez" yap, sonra izin ver.
  - Yeni migration dosyasının zaman damgası, `supabase/migrations/` dizinindeki EN
    BÜYÜK damgadan BÜYÜK olmalıdır (bugün: `20260828250000`'den sonra). Damgalar
  ```
  **YENİ (birebir):**
  ```markdown
  - Yeni tablo oluşturduğunda RLS'i (Row Level Security — satır bazlı erişim
    kontrolü) mutlaka aç ve varsayılanı "kimse erişemez" yap, sonra izin ver.
  - (G40, 2026-08-28) **Grant modeli KAPALIDIR** (teknik-mimari.md §4.6). `public`
    şemasındaki yeni **tablo ve sequence**'lar artık "kimse erişemez" DOĞAR — ihtiyaç
    varsa hak AÇIKÇA `grant` edilir (ör. `grant select on public.yeni_tablo to
    authenticated;`). Yeni **fonksiyon** "kimse erişemez" DOĞAMAZ: PostgreSQL'in
    kablolu varsayılanı her fonksiyona `PUBLIC EXECUTE` verir ve bu varsayılan
    `alter default privileges` ile kaldırılamaz — bu yüzden fonksiyon yaratan HER
    migration `revoke all on function public.<ad>(<imza>) from public, anon,
    authenticated;` üçlüsünü yazmak ZORUNDADIR (§4.2 md.8'in devamı). Tek zorlayıcı
    kapı: `supabase/tests/database/95_g40_grant_paritesi.sql`.
    ⚠ Kural YALNIZ `public` şeması ve YALNIZ `postgres` sahipliğindeki nesneler için
    geçerlidir: `pg_default_acl`'de `postgres|storage` (r/f/S) ve `supabase_admin|public`
    (r/f/S) satırları sızıntıyı sürdürür — birincisine G40 bilinçli dokunmadı (§2.4 kapsam
    kararı), ikincisini `postgres` değiştiremez. Bekçinin 1 numaralı assert'i yalnız
    `defaclrole='postgres'` + `public` satırlarını ölçer; `public`'te başka sahiple doğan
    bir nesneyi 3 ve 4 numaralı assert'ler (sahiplik ön koşulu), sızıntılı hakkı ise
    5/7/8/14/19 numaralı assert'ler yakalar.
  - Yerel Supabase komutları **sürüme pinli** koşulur: `npx -y supabase@2.116.0 …`
    (`start`, `db reset`, `test db`, `status`). Pin'siz `npx supabase` 2026-08-26'da
    2.114.0 → 2.116.0'a atlayıp yerel yığının Data API ayrıcalık davranışını
    değiştirdi. CI/deploy tarafında aynı pin `$SUPABASE_CLI` job-env değişkenindedir
    (`.github/workflows/saas-ci.yml` · `saas-deploy.yml` · `saas-e2e.yml`); sürüm üç
    dosyada AYNIDIR, yükseltme bilinçli tek commit'tir.
  - Yeni migration dosyasının zaman damgası, `supabase/migrations/` dizinindeki EN
    BÜYÜK damgadan BÜYÜK olmalıdır (bugün: `20260828260000`'den sonra). Damgalar
  ```
  ⚠ Damga ucu ESKİ metinde `20260828250000`'dir (`20260828220000` DEĞİL — o değer G39
  öncesinde bayattı ve G39 zaten düzeltti; inceleme B-M6). Dosyanın gerçek metnini
  kopyalayın.
  ⚠ Bu metindeki `teknik-mimari.md §4.6` ve `docs/audit/40-grant-paritesi.md` atıfları Task 4'te
  yaratılır; iki commit arası "ileriye dönük atıf"tır ve seri kapanınca geçerli olur.

- [ ] **Step 14 — CLAUDE.md doğrulaması.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && grep -n '20260828260000\|20260828250000\|20260828220000' CLAUDE.md && \
  grep -n 'npx -y supabase@2.116.0\|95_g40_grant_paritesi' CLAUDE.md
  ```
  Expected: `20260828260000` **1 kez** (damga satırı); `20260828250000` ve `20260828220000`
  **0 kez**; `npx -y supabase@2.116.0` **1 kez**; `95_g40_grant_paritesi` **1 kez**.

- [ ] **Step 15 — "Yeşil-görev" kuralının bu görevdeki karşılığı.**
  Run: `cd "e:/Proje/Kayıt" && git diff --name-only`
  Expected: TAM 4 dosya — `.github/workflows/saas-ci.yml`, `.github/workflows/saas-deploy.yml`,
  `.github/workflows/saas-e2e.yml`, `CLAUDE.md`. Hiçbiri `.sql`/`.ts`/`.tsx` DEĞİL.
  Bu görev veritabanına, migration'a ve `apps/web` kaynağına dokunmadığı için Global
  Constraints'in "her görev sonunda `db reset` + `test db` + vitest/lint/build" kuralı
  **yeniden koşu gerektirmez**; Task 1'in yeşil koşusu geçerliliğini korur. Bu gerekçe
  commit gövdesine YAZILIR (aşağıdaki mesajda vardır) — sessizce atlanmaz.

- [ ] **Step 16 — Commit.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && git add .github/workflows/saas-ci.yml .github/workflows/saas-deploy.yml .github/workflows/saas-e2e.yml CLAUDE.md && git commit -q -F - <<'EOF'
  chore(ci): Supabase CLI 2.116.0 pini (8 cagri) + CLAUDE.md yerel komut kurali (G40 Task 2)

  Uc workflow'daki 8 Supabase CLI cagrisi `npx -y $SUPABASE_CLI` bicimine cevrildi;
  her workflow'un jobs.<id>.env blogunda `SUPABASE_CLI: supabase@2.116.0` tanimli.
  saas-deploy.yml'de `secrets set` cagrisi da pinlendi (pin'siz kalan tek cagri isin
  amacini bosa cikarirdi). "Supabase migrations + functions" adiminin kendi env blogu
  degismedi — adim duzeyi env job duzeyini silmez, birlestirir.

  CLAUDE.md: (a) migration damga ucu 20260828260000; (b) grant modeli kapalidir —
  yeni tablo/sequence acik grant ister, yeni fonksiyon uclu revoke ZORUNLU (bekci 95);
  (c) yerel Supabase komutlari `npx -y supabase@2.116.0` ile kosulur.

  Bu gorev .sql/.ts/.tsx dosyasina dokunmadigi icin pgTAP/vitest/lint/build yeniden
  kosulmadi; Task 1'in yesil kosusu gecerlidir. YAML gecerliligi yerelde cozumleyici
  olmadan kanitlanamadi (PyYAML/js-yaml yok, yeni paket yasak) — girinti sutunu grep'i
  + gorsel diff yapildi, nihai kanit ilk dev push'unda Actions'in kendi parse'idir.

  Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
  EOF
  ```
  Expected: `4 files changed`; `git log --oneline -1` yeni commit'i gösterir.
  ⚠ Heredoc satırlarındaki baştaki 2 boşluğu KOPYALAMAYIN — commit gövdesi girintisiz
  yazılır (yukarıdaki blok okunabilirlik için girintilidir).

---

### Task 3: Doğrulama — el dumanları (yerel) + Katman A hassasiyet kanıtı + ACL sayımları

**Files:** Hiçbir repo dosyası DEĞİŞMEZ. **Commit YOK.** Tek çıktı:
`.superpowers/sdd/40-grant-paritesi/task-3-report.md` (dizin `.gitignore:14` ile git dışıdır).

**Interfaces**

- **Consumes:**
  - Task 1: `supabase/migrations/20260828260000_g40_grant_paritesi.sql` uygulanmış olmalı
    (yerel DB'de) + `supabase/tests/database/95_g40_grant_paritesi.sql` yeşil.
  - Task 2: tüm yerel komutlar `npx -y supabase@2.116.0 …` biçiminde koşulur.
  - Bu plandaki **"ACL sayım sorguları" bloğu** (aşağıda §S) — ACL sayımının **TEK kaynağıdır**;
    Task 1 **Step 3 ve Step 22'de** ve Task 5'te AYNI dosya koşulur, farklı bir sorgu yazılmaz.
  - Bu plandaki **"migration ÖNCESİ yerel taban"** tablosu (aşağıda §Ö) — 2026-08-27'de
    d1174b02 ağacında, migration uygulanmadan ölçülmüştür; Task 3 bunu YENİDEN ÖLÇEMEZ
    (migration artık uygulanmıştır), tabloyu olduğu gibi rapora taşır.
- **Produces:**
  - `task-3-report.md` §3/§4/§5 — Task 4 bunları `docs/audit/40-grant-paritesi.md`'nin
    §3/§4/§5 bölümlerine AYNEN taşır.
  - Sorun/sapma listesi (§6) — Task 4 §6'ya devreder.

---

#### §Ö — Migration ÖNCESİ yerel taban (2026-08-27, d1174b02; YENİDEN ÖLÇÜLMEZ)

Aşağıdaki değerler plan yazımı sırasında `docker exec supabase_db_anaokulu psql -U postgres
-d postgres` ile salt-okuma olarak ölçüldü. Rapordaki "önce" sütunu bu tablodan doldurulur.

| Ölçüm (§S sorgusu) | Canlı `anaokulu-prod` (spec §1.2, 2026-08-27) | Yerel (G39 ucu, migration ÖNCESİ) |
|---|---|---|
| S1 · `anon` etkin EXECUTE | **74 / 154** | **78 / 182** |
| S2b · `anon` etkin SELECT (relkind r,p,v,m,f = 72) | — | **45 / 72** |
| S2b · `anon` etkin INSERT | **42 / 66** | **44 / 72** |
| S3b · `authenticated` etkin INSERT | **56 / 66** | **58 / 72** |
| S3b · `authenticated` TRIGGER∨REFERENCES∨MAINTAIN | **59** tablo | **59 / 72** |
| S4 · `authenticated` kolon-seviyesi UPDATE | — | `organizations` × 5 kolon (`address, city, logo_url, name, phone`) |
| S5 · `PUBLIC` (grantee 0) EXECUTE taşıyan fonksiyon | — | **22 / 182** |
| S6 · sequence'larda anon/authenticated | — | **12 satır** (2 sequence × 2 rol × USAGE/SELECT/UPDATE) |
| S7 · `pg_default_acl` (postgres/public) sızıntısı | yerelle **birebir aynı** | `r`=**16**, `f`=**2**, `S`=**6** |
| S8 · 5 fonksiyonda `service_role` EXECUTE | — | **5/5 `t`** |
| S9 · 11 policy fonksiyonunda `authenticated` DOĞRUDAN EXECUTE | — | **11/11 `t`** |
| S10 · `public` nesne/fonksiyon sahipliği | §7 prob'uyla doğrulanacak | **327 nesne + 182 fonksiyon, %100 `postgres`** |

⚠ Sayım tabanının `72` olması **relkind `r,p,v,m,f`** (70 tablo + 2 view) süzgecinden gelir;
yalnız tablo (`r,p`) süzgeciyle taban `70` olur ve `anon INSERT 42 / auth INSERT 56 / x·t·m 57`
çıkar. §S sorguları **her yerde `r,p,v,m,f`** kullanır; iki taban karıştırılmaz.

---

#### §S — ACL sayım sorguları (Task 1 · Task 3 · Task 5 ORTAK blok — birebir aynı)

**Kısaltma (BAĞLAYICI):** `$G40P` =
`C:\Users\omrko\AppData\Local\Temp\claude\e--Proje-Kay-t\5c1f568e-33fc-4b39-b8e7-0d8092bb7609\scratchpad\g40p`
Aşağıdaki TÜM adımlarda `…` yerine bu yol AÇIKÇA yazılır; komutlarda literal `…` KULLANILMAZ.

Dosyaya yazılır: `$G40P\sayim.sql`
(yerelde `docker exec … psql -f -` ile, hosted'da aynı SQL MCP `execute_sql` ile koşulur).

```sql
\pset pager off
-- S1: anon ETKIN EXECUTE (fonksiyon sayisi)
select count(*) as anon_execute
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and has_function_privilege('anon', p.oid, 'EXECUTE');

-- S1b: anon ETKIN EXECUTE alan fonksiyonlarin TAM listesi
select p.oid::regprocedure::text as imza
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and has_function_privilege('anon', p.oid, 'EXECUTE')
order by 1;

-- S2: anon ETKIN tablo/view haklari (nesne + ayricalik; PUBLIC dahil, NULL-guvenli)
select c.relname, a.privilege_type
from pg_class c,
     aclexplode(coalesce(c.relacl,
       acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner))) a
where c.relnamespace = 'public'::regnamespace
  and c.relkind in ('r','p','v','m','f')
  and a.grantee in (0, 'anon'::regrole::oid)
order by 1, 2;

-- S2b: anon ETKIN SELECT/INSERT sayilari
select count(*) filter (where has_table_privilege('anon', c.oid, 'SELECT')) as anon_select,
       count(*) filter (where has_table_privilege('anon', c.oid, 'INSERT')) as anon_insert,
       count(*) as toplam
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f');

-- S3: authenticated TABLO-seviyesi yazma haklari (tam liste)
select c.relname, a.privilege_type
from pg_class c,
     aclexplode(coalesce(c.relacl, acldefault('r'::"char", c.relowner))) a
where c.relnamespace = 'public'::regnamespace
  and c.relkind in ('r','p','v','m','f')
  and a.grantee = 'authenticated'::regrole::oid
  and a.privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
order by 1, 2;

-- S3b: authenticated INSERT sayisi + TRIGGER/REFERENCES/MAINTAIN tasiyan nesne sayisi
select count(*) filter (where has_table_privilege('authenticated', c.oid, 'INSERT')) as auth_insert,
       count(*) filter (where has_table_privilege('authenticated', c.oid, 'TRIGGER')
                          or has_table_privilege('authenticated', c.oid, 'REFERENCES')
                          or has_table_privilege('authenticated', c.oid, 'MAINTAIN')) as auth_xtm,
       count(*) as toplam
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f');

-- S4: authenticated KOLON-seviyesi yazma grantlari
select c.relname, att.attname, a.privilege_type
from pg_attribute att
join pg_class c on c.oid = att.attrelid,
     aclexplode(att.attacl) a
where c.relnamespace = 'public'::regnamespace
  and att.attacl is not null
  and a.grantee = 'authenticated'::regrole::oid
  and a.privilege_type in ('INSERT','UPDATE')
order by 1, 2;

-- S5: PUBLIC(0) EXECUTE tasiyan public fonksiyon sayisi (NULL proacl DAHIL)
select count(*) as public_execute
from pg_proc p,
     aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
where p.pronamespace = 'public'::regnamespace
  and a.grantee = 0 and a.privilege_type = 'EXECUTE';

-- S6: sequence larda anon/authenticated/PUBLIC
select c.relname, a.grantee::regrole::text as kime, a.privilege_type
from pg_class c,
     aclexplode(coalesce(c.relacl, acldefault('s'::"char", c.relowner))) a
where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
  and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
order by 1, 2, 3;

-- S7: pg_default_acl (postgres, public) icinde anon/authenticated sizintisi
select d.defaclobjtype,
       (select count(*) from aclexplode(d.defaclacl) a
         where a.grantee in ('anon'::regrole::oid, 'authenticated'::regrole::oid)) as sizinti
from pg_default_acl d
where d.defaclrole = 'postgres'::regrole
  and d.defaclnamespace = 'public'::regnamespace
order by 1;

-- S8: 5 nokta-atisi fonksiyonda service_role EXECUTE
select p.oid::regprocedure::text as imza,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('lottery_shuffle','effective_feature','cancel_attendance_alert',
                    'save_alert_rules','save_alert_template')
order by 1;

-- S9: 11 policy fonksiyonunda authenticated DOGRUDAN EXECUTE
select p.oid::regprocedure::text as imza,
       exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
                where a.grantee = 'authenticated'::regrole::oid and a.privilege_type = 'EXECUTE') as dogrudan
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('role_can','current_role','current_org_ids','current_location_ids',
                    'current_guardian_child_ids','current_teacher_child_ids','current_teacher_class_ids',
                    'user_can_access_location','mfa_dogrulanmis_faktor_var','destek_yazma_engelli',
                    'guardian_sees_class_on')
order by 1;

-- S10: public semadaki nesne/fonksiyon sahipligi (Katman A'nin tek dayanagi)
select pg_get_userbyid(c.relowner) as sahip, count(*) as nesne
from pg_class c where c.relnamespace = 'public'::regnamespace group by 1 order by 2 desc;
select pg_get_userbyid(p.proowner) as sahip, count(*) as fonksiyon
from pg_proc p where p.pronamespace = 'public'::regnamespace group by 1 order by 2 desc;
```

**S9'un doğrulanmış imzaları** (bu plan yazılırken `pg_proc`'tan okundu — Task 1'in sigorta
grant'ları da bu imzaları kullanır): `"current_role"(uuid)` (⚠ `current_role` ayrılmış
sözcüktür, çift tırnak ZORUNLU) · `current_guardian_child_ids()` · `current_location_ids(uuid)` ·
`current_org_ids()` · `current_teacher_child_ids()` · `current_teacher_class_ids()` ·
`destek_yazma_engelli()` · `guardian_sees_class_on(uuid,date)` · `mfa_dogrulanmis_faktor_var()` ·
`role_can(text,text)` · `user_can_access_location(uuid,uuid,uuid)`.

---

#### Adımlar

**A. Ön koşullar**

- [ ] **Step 1 — Temiz ağaç + Task 1/2 commit'leri yerinde.**
  Run: `cd "e:/Proje/Kayıt" && git status --short && git log --oneline -3`
  Expected: `git status` BOŞ; son iki commit `chore(ci): … (G40 Task 2)` ve
  `feat(guvenlik): … (G40 Task 1)`.

- [ ] **Step 2 — Yerel yığını sürüme pinli başlat (edge_runtime DAHİL).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 start`
  Expected: `supabase local development setup is running.` + API URL `http://127.0.0.1:54321`.
  ⚠ Bu adım ZORUNLUDUR: `supabase_edge_runtime_anaokulu` konteyneri plan yazımı sırasında
  `Exited (137)` durumundaydı; ayakta değilken `GET /functions/v1/health` **503
  `{"message":"name resolution failed"}`** döner ve bu bir G40 bulgusu SANILIR.

- [ ] **Step 3 — Konteyner durumunu doğrula.**
  Run: `docker ps --format "{{.Names}}\t{{.Status}}" | grep -E "edge_runtime|_db_|_rest_|_kong_|_storage_"`
  Expected: `supabase_edge_runtime_anaokulu` satırı **`Up`** (Exited DEĞİL); db/rest/kong/storage
  de `Up`.

- [ ] **Step 4 — Migration'ın yerelde uygulı olduğunu doğrula.**
  Run:
  ```bash
  docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -c \
    "select version from supabase_migrations.schema_migrations order by version desc limit 3;"
  ```
  Expected: en üstte `20260828260000`. Yoksa DUR — `npx -y supabase@2.116.0 db reset` koş
  ve tekrar bak.

- [ ] **Step 5 — Dev sunucusunu başlat (arka planda).**
  Run (ARKA PLANDA — Bash tool `run_in_background: true`; PowerShell'de
  `Start-Process npm -ArgumentList 'run','dev' -WorkingDirectory 'e:/Proje/Kayıt/apps/web'`):
  `cd "e:/Proje/Kayıt/apps/web" && npm run dev`
  Expected: `Local: http://localhost:5173/`. Hazır olma kontrolü:
  `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5173` → **200**.
  Tur boyunca açık kalır; Step 36'dan sonra durdurulur.

- [ ] **Step 6 — Demo kimlik bilgilerini not et.**
  Kaynak: `supabase/seed.sql:4`. Kullanıcılar: `demo-mudur@ornek.local` (owner) ·
  `demo-ogretmen@ornek.local` (teacher) · `demo-veli@ornek.local` (parent); şifre **hepsinde**
  `DemoOkul2026!`. Tur adresi `http://localhost:5173`. Platform-admin dumanı için G38 kalıbı
  (`docs/audit/38-destek-oturumu.md` §4 ön hazırlık) kullanılır: org'suz bir
  `padmin-duman@ornek.local` + ikinci bir okul psql ile elle kurulur, iş bitince
  `npx -y supabase@2.116.0 db reset` ile temizlenir.

- [ ] **Step 7 — anon anahtarını kabuğa al.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && ANON=$(npx -y supabase@2.116.0 status -o env | grep '^ANON_KEY=' | cut -d'"' -f2) && echo "uzunluk=${#ANON}"
  ```
  Expected: `uzunluk=153` (yerel sabit demo JWT; secret DEĞİL, CI ile ortaktır).

**B. Anon prob'ları (curl) — G40'ın çekirdek iddiası**

- [ ] **Step 8 — P1 · `health` EF: anon `plans` SELECT'in TEK tüketicisi.**
  Run: `curl -s -w "\nHTTP %{http_code}\n" "http://127.0.0.1:54321/functions/v1/health" -H "apikey: $ANON"`
  Expected: **HTTP 200** ve gövde `{"ok":true,"sha":"dev","ts":"…"}`.
  ⚠ `ok:false` + 503 gelirse: `plans` SELECT grant'ı kaybolmuştur (migration'ın anon istisna
  satırı eksik) — KIRMIZI bulgu. `{"message":"name resolution failed"}` gelirse Step 2'ye dön
  (bu G40 bulgusu DEĞİL, konteyner bulgusudur).

- [ ] **Step 9 — P2 · anon `plans` SELECT (PostgREST doğrudan) AÇIK kalmalı.**
  Run: `curl -s -w "\nHTTP %{http_code}\n" "http://127.0.0.1:54321/rest/v1/plans?select=code&limit=3" -H "apikey: $ANON"`
  Expected: **HTTP 200** + satırlı gövde, ör. `[{"code":"starter"},{"code":"trial"},{"code":"pro"}]`.
  (Migration ÖNCESİ ölçüm de aynıydı — bu prob "istisna korundu mu?" sorusunu yanıtlar.)

- [ ] **Step 10 — P3 · anon `children` SELECT KAPANMALI.**
  Run: `curl -s -w "\nHTTP %{http_code}\n" "http://127.0.0.1:54321/rest/v1/children?select=id&limit=1" -H "apikey: $ANON"`
  Expected (G40 SONRASI): **HTTP 401** (kimliksiz istekte PostgREST `42501`'i anon rolünde
  401'e eşler; JWT taşıyan bir istekte aynı hata **403** gelir — G38 §4 madde 1.6/1.6b emsali).
  Gövdede `"code":"42501"` ve `permission denied for table children` metni **ZORUNLU KANIT**;
  hangi HTTP kodunun geldiği rapora AYNEN yazılır.
  ⚠ Migration ÖNCESİ bu prob **HTTP 200 `[]`** dönüyordu (grant vardı, satırları RLS
  süzüyordu) — `[]` görmek G40'ın uygulanmadığı anlamına gelir.

- [ ] **Step 11 — P4 · anon `get_invitation_preview` EXECUTE'u AÇIK kalmalı.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" -X POST "http://127.0.0.1:54321/rest/v1/rpc/get_invitation_preview" \
    -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_token":"yok-boyle-bir-token"}'
  ```
  Expected: **HTTP 200** + `[]` (fonksiyon `returns setof`; geçersiz token'da boş küme).
  Parametre adı `p_token`'dır (`pg_get_function_arguments` ile doğrulandı).
  ⚠ 404 `PGRST202` gelirse EXECUTE revoke edilmiştir → KIRMIZI bulgu.

- [ ] **Step 12 — P5 · anon `role_can` EXECUTE'u AÇIK kalmalı (209 policy'nin ortak paydası).**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" -X POST "http://127.0.0.1:54321/rest/v1/rpc/role_can" \
    -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_role":"owner","p_permission":"children.manage"}'
  ```
  Expected: **HTTP 200** + `true`/`false`. Parametre adları çağrıdan önce
  `docker exec … psql -c "select pg_get_function_arguments(oid) from pg_proc where
  pronamespace='public'::regnamespace and proname='role_can';"` ile doğrulanır ve gerçek
  adlar kullanılır.
  ⚠ 404/401 gelirse `role_can` istisnası kaybolmuştur → 209 policy'nin anon değerlendirmesi
  `42501` ile ÇÖKER (spec §2) → KIRMIZI bulgu, migration düzeltilmeden devam edilmez.

- [ ] **Step 13 — P6 · anon `current_org_ids` EXECUTE'u KAPANMALI (revoke edilen taraf).**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" -X POST "http://127.0.0.1:54321/rest/v1/rpc/current_org_ids" \
    -H "apikey: $ANON" -H "Content-Type: application/json" -d '{}'
  ```
  Expected: KAPALI. İki geçerli biçim vardır ve hangisinin geldiği rapora yazılır:
  (a) **404** `{"code":"PGRST202", …}` — PostgREST şema önbelleğinde artık görünmüyor;
  (b) **401/403** `{"code":"42501", "message":"permission denied for function current_org_ids"}`.
  **HTTP 200 KABUL EDİLEMEZ.**

- [ ] **Step 14 — P7 · anon `org-logos` public URL okuması (storage'a dokunulmadı kanıtı).**
  Ön koşul: **Step 30 (D12 · Okul künyesi + logo)**'da `/settings/organization` ekranından bir
  logo yüklenmiş olmalı — plan yazımı sırasında `storage.objects` içinde `org-logos` altında
  **0 satır** vardı. ⚠ Bu yüzden P7, B bölümünün ilk turunda ATLANIR ve Step 30'dan SONRA koşulur.
  Run (önce yolu al, sonra oku):
  ```bash
  LOGOPATH=$(docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -tAc \
    "select name from storage.objects where bucket_id='org-logos' order by created_at desc limit 1;")
  echo "yol=$LOGOPATH"
  curl -s -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:54321/storage/v1/object/public/org-logos/$LOGOPATH"
  ```
  Expected: `yol=` dolu; HTTP **200**.
  Kontrol prob'u (olmayan dosya): aynı URL'de uydurma bir yol → **HTTP 400** ve gövde
  `{"statusCode":"404","error":"not_found","message":"Object not found","code":"NoSuchKey"}`
  (Supabase Storage 404'ü HTTP 400 gövdesinde taşır — plan yazımında ölçüldü; 404 BEKLEMEYİN).

- [ ] **Step 14b — P8 · anon `storage.objects` policy zinciri (C1 kapısı).**
  Run: `curl -s -w "\nHTTP %{http_code}\n" -X POST "http://127.0.0.1:54321/storage/v1/object/list/org-logos" -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -H "Content-Type: application/json" -d '{"prefix":"","limit":5}'`
  Expected: **HTTP 200** + `[]` (migration ÖNCESİ ölçülen değer). Gövdede
  `permission denied for function` geçerse C1 gerçekleşmiştir → Seçenek A uygulanır ve
  "anon EXECUTE = 2" kabul kriteri 6'ya güncellenir.
  ⚠ Bağlam (inceleme A-C1, ÖLÇÜLDÜ): `storage.objects` üzerindeki 13 `{public}` rollü policy
  yalnız `role_can`'e DEĞİL, dört `public` fonksiyonuna daha bağlıdır (`"current_role"(uuid)`,
  `current_org_ids()`, `current_teacher_child_ids()`, `current_guardian_child_ids()`). Bunlar
  G40'ta `anon`'dan alınır; bu yüzden `anon`'un DOĞRUDAN `storage.objects` sorgusu "0 satır"
  yerine `42501 permission denied for function current_teacher_child_ids` ile ÇÖKER
  (fonksiyonlar InitPlan olduğu için bucket süzgeci hatayı ENGELLEMEZ). Bugün uygulamada
  `anon`'un storage sorgusu YOKTUR (`getPublicUrl` istemci-tarafıdır) — bu **bilinçli kabul
  edilmiş bir kenar durumdur** (bekçi 95'in 27 numaralı assert'i kalıcı kaydıdır,
  teknik-mimari.md §4.6). Bu prob'un sonucu (200 `[]` mi, 4xx/5xx + `permission denied for
  function` mu) rapora AYNEN yazılır; Step 14'ün `/object/public/…` yolu bu kırılmayı
  GİZLEYEBİLİR (o yol Storage servisinin kendi bağlantısını kullanır).

**C. Katman A hassasiyet kanıtı (geri alınmış transaction)**

- [ ] **Step 15 — Kanıt bloğunu dosyaya yaz.**
  Dosya: `$G40P\katmanA.sql` (tam metin):
  ```sql
  \pset pager off
  begin;
  create table public.g40_kanit_tablo (id int primary key);
  create sequence public.g40_kanit_seq;
  create function public.g40_kanit_fn() returns int language sql immutable as $$ select 1 $$;
  select 'tablo/anon/SELECT' as olcum, has_table_privilege('anon','public.g40_kanit_tablo','SELECT') as sonuc
  union all select 'tablo/anon/INSERT', has_table_privilege('anon','public.g40_kanit_tablo','INSERT')
  union all select 'tablo/authenticated/SELECT', has_table_privilege('authenticated','public.g40_kanit_tablo','SELECT')
  union all select 'tablo/authenticated/INSERT', has_table_privilege('authenticated','public.g40_kanit_tablo','INSERT')
  union all select 'tablo/authenticated/TRUNCATE', has_table_privilege('authenticated','public.g40_kanit_tablo','TRUNCATE')
  union all select 'sequence/anon/USAGE', has_sequence_privilege('anon','public.g40_kanit_seq','USAGE')
  union all select 'sequence/authenticated/USAGE', has_sequence_privilege('authenticated','public.g40_kanit_seq','USAGE')
  union all select 'fonksiyon/anon/EXECUTE (PUBLIC uzerinden — BEKLENEN true)',
                   has_function_privilege('anon','public.g40_kanit_fn()','EXECUTE');
  select 'proacl' as ne, coalesce(p.proacl::text,'(NULL = hard-wired =X/postgres)') as deger
  from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='g40_kanit_fn';
  select 'relacl' as ne, coalesce(c.relacl::text,'(NULL)') as deger
  from pg_class c where c.relnamespace='public'::regnamespace and c.relname='g40_kanit_tablo';
  rollback;
  select 'temizlik dogrulama' as ne, count(*) as kalan
  from pg_class where relnamespace='public'::regnamespace and relname like 'g40_kanit%';
  ```

- [ ] **Step 16 — Kanıt bloğunu koş.**
  Run: `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -f - < "C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p/katmanA.sql"`
  Expected (G40 SONRASI):
  - `tablo/anon/SELECT` · `tablo/anon/INSERT` · `tablo/authenticated/SELECT` ·
    `tablo/authenticated/INSERT` · `tablo/authenticated/TRUNCATE` → hepsi **`f`**
  - `sequence/anon/USAGE` · `sequence/authenticated/USAGE` → **`f`**
  - `fonksiyon/anon/EXECUTE` → **`t`** ← **BEKLENEN**, kusur DEĞİL (spec §3.1: Katman A
    fonksiyonlarda fiilen no-op'tur; PUBLIC EXECUTE varsayılanı `alter default privileges`
    ile kaldırılamaz). Bunu yakalayan kapı bekçi 95'in 14 numaralı assert'idir
    (spec §4.2 iddia grubu 4).
  - `proacl` → `{=X/postgres,postgres=X/postgres,service_role=X/postgres}` (anon/authenticated
    GİTMİŞ, `=X` yani PUBLIC KALMIŞ)
  - `relacl` → yalnız `postgres` ve `service_role` girdileri
  - `temizlik dogrulama` → **`kalan = 0`** (rollback nesneleri sildi)
  **Migration ÖNCESİ aynı blok** (plan yazımında ölçüldü) 8 satırın **hepsinde `t`**,
  `proacl = {=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,
  service_role=X/postgres}`, `relacl = {postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,
  authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}` veriyordu — bu "önce"
  çıktısı da rapora yazılır (kanıtın anlamı farktır).

**D. ACL sayımları (§S bloğu)**

- [ ] **Step 17 — §S bloğunu koş ve çıktıyı sakla.**
  Run:
  ```bash
  G40P="C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p"
  docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -f - \
    < "$G40P/sayim.sql" > "$G40P/sayim-sonra.txt" 2>&1; \
    head -40 "$G40P/sayim-sonra.txt"
  ```
  Expected (G40 SONRASI — kabul kriterleri, spec §9):
  | Sorgu | Beklenen |
  |---|---|
  | S1 | **2** |
  | S1b | tam olarak `get_invitation_preview(text)` ve `role_can(text,text)` |
  | S2 | tek satır: `plans | SELECT` |
  | S2b | `anon_select=1`, `anon_insert=0`, `toplam=72` |
  | S3 | yalnız §2.1 izin listesi: `announcement_templates` I/D · `announcements` I/U · `attendance` I/U · `class_teachers` I/D · `classes` I/U · `daily_reports` I/U · `events` I/U/D · `locations` I/U · `user_locations` I/D (TRUNCATE/REFERENCES/TRIGGER/MAINTAIN satırı YOK) |
  | S3b | `auth_insert=9`, `auth_xtm=0`, `toplam=72` |
  | S4 | `organizations` × 5 kolon UPDATE (`address, city, logo_url, name, phone`) **+** `profiles.full_name` UPDATE → **6 satır** |
  | S5 | **0** |
  | S6 | **0 satır** |
  | S7 | `r`, `f`, `S` üç satırının **sızıntı sütunu 0** |
  | S8 | 5 satırın hepsinde `service_role_execute = f` |
  | S9 | 11 satırın hepsinde `dogrudan = t` |
  | S10 | `postgres` tek sahip (nesne ≥327, fonksiyon ≥182) |
  ⚠ S3'te `organizations` ve `profiles` **tablo-seviyesi** UPDATE satırı ÇIKMAMALIDIR
  (ikisi de kolon-seviyesine indirildi; S4'te görünürler).

- [ ] **Step 18 — Sapma varsa DUR.**
  Yukarıdaki 12 satırdan biri tutmuyorsa: Task 1'e geri dönülür (migration ya da bekçi
  eksik/yanlış). Rapora sapma AYNEN yazılır; el dumanlarına geçilmez.

**E. El dumanları (spec §4.4'ün HER kalemi)**

Ortam: `http://localhost:5173`, `demo-mudur@ornek.local` / `DemoOkul2026!` (aksi belirtilmedikçe).
Her kalemde beklenen: **işlem başarılı + konsolda `42501` / `permission denied` YOK**.
`docs/audit/38-destek-oturumu.md` §5 kalıbı: her kalem için sonuç sütunu doldurulur, kritik
ekranların 1440 açık tema görüntüsü `.playwright-mcp/g40-duman/` altına alınır.

- [ ] **Step 19 — D1 · Mesaj Merkezi canlı akış (Realtime `messages` SELECT).**
  Yol: iki sekme — sekme A `demo-mudur`, sekme B `demo-ogretmen`; ikisi de `/messages`.
  Beklenen: A'nın gönderdiği mesaj B'de **sayfa yenilemeden** belirir. (Realtime yayın
  `authenticated` SELECT'ine bağlıdır; G40 SELECT'e DOKUNMADI.)

- [ ] **Step 20 — D2 · Yoklama kaydet (`attendance` INSERT+UPDATE).**
  Yol: `/attendance` → bir sınıf seç → birkaç çocuğu "geldi/gelmedi" işaretle → **Kaydet**.
  Sonra aynı ekranda bir işareti değiştir → **Kaydet** (UPDATE ayağı).
  Beklenen: iki kayıt da başarılı (`save_attendance` SECURITY INVOKER'dır — yazma
  `authenticated` kimliğiyle `attendance` tablosuna gider).

- [ ] **Step 21 — D3 · Günlük rapor kaydet (`daily_reports` INSERT+UPDATE).**
  Yol: `/reports/new` → çocuk + tarih seç → alanları doldur → **Kaydet**; sonra aynı raporu
  yeniden aç → değiştir → **Kaydet**.
  Beklenen: ikisi de başarılı (`save_daily_reports` SECURITY INVOKER).

- [ ] **Step 22 — D4 · Duyuru oluştur + sil (`announcements` INSERT + UPDATE).**
  ⚠ Üründe duyuru DÜZENLEME ekranı YOKTUR (`features/announcements/api.ts`te
  `updateAnnouncement` yok); UPDATE ayağı soft-delete (`deleted_at`) üzerinden kanıtlanır —
  spec §4.4'ün "düzenle" ifadesi kod karşılığı olmayan bir beklentidir.
  Yol: `/announcements/new` → başlık+metin+hedef kitle → **Yayınla** (INSERT);
  `/announcements` → aynı duyuruyu **Sil** (⚠ soft delete: `deleted_at` UPDATE'idir,
  `features/announcements/api.ts:130`).
  Beklenen: ikisi de başarılı; listeden düşer.

- [ ] **Step 23 — D5 · Duyuru şablonu oluştur / sil (`announcement_templates` INSERT+DELETE).**
  Yol: `/announcements/new` → **Şablon Kütüphanesi** paneli
  (`features/announcements/components/sablon-kutuphanesi.tsx`) → "Şablon olarak kaydet"
  (INSERT) → aynı şablonu **Sil** (hard DELETE).
  Beklenen: ikisi de başarılı. ⚠ Bu tabloda UPDATE policy'si YOKTUR; düzenleme denenmez.

- [ ] **Step 24 — D6 · Etkinlik oluştur / düzenle / sil (`events` INSERT+UPDATE+DELETE).**
  Yol: `/calendar` → **Yeni etkinlik** (INSERT) → aynı etkinliği aç → başlığı değiştir →
  **Kaydet** (UPDATE) → **Sil** (DELETE).
  Beklenen: üçü de başarılı — izin listesindeki tek üç-ayrıcalıklı tablo budur.

- [ ] **Step 25 — D7 · Sınıf oluştur / düzenle (`classes` INSERT+UPDATE).**
  Yol: `/classes` → **Yeni sınıf** (INSERT) → aynı sınıfı düzenle → **Kaydet** (UPDATE).
  Beklenen: ikisi de başarılı. (Sınıf silme de soft-delete UPDATE'idir.)

- [ ] **Step 26 — D8 · Öğretmen ata / kaldır (`class_teachers` INSERT+DELETE).**
  Yol: `/classes/:classId` → **Öğretmen ata** → `demo-ogretmen` seç (INSERT) → aynı
  öğretmeni **Kaldır** (DELETE).
  Beklenen: ikisi de başarılı.

- [ ] **Step 27 — D9 · Kampüs oluştur / düzenle (`locations` INSERT+UPDATE).**
  Yol: `/settings/locations` → **Yeni kampüs** (INSERT) → düzenle → **Kaydet** (UPDATE) →
  kampüsü **Pasife al** (bu da UPDATE'tir, `is_active=false`).
  Beklenen: üçü de başarılı. ⚠ Son aktif kampüsü pasife almayın — DB tetikleyicisi
  `son_aktif_kampus` fırlatır (bu G40 bulgusu DEĞİLDİR).

- [ ] **Step 28 — D10 · Personel↔kampüs ata / kaldır (`user_locations` INSERT+DELETE).**
  Yol: `/settings/locations` → kampüs seç → **Personel Ataması**
  (`features/locations/components/kampus-personel-atama.tsx`) → bir personeli işaretle
  (INSERT) → kaydet; sonra işareti kaldır (DELETE) → kaydet.
  Beklenen: ikisi de başarılı.

- [ ] **Step 29 — D11 · Profil adı güncelle (`profiles` kolon-seviyesi UPDATE).**
  Yol: `/settings/profile` → **Ad Soyad** alanını değiştir → **Kaydet**.
  Beklenen: başarılı. Bu, G40'ın `profiles`'ı tablo-seviyesinden `full_name` kolonuna
  DARALTMASININ tek ürün kanıtıdır.

- [ ] **Step 30 — D12 · Okul künyesi güncelle (`organizations` 5 kolon UPDATE) + logo yükle.**
  Yol: `/settings/organization` → ad/telefon/adres/şehir alanlarını değiştir → **Kaydet**;
  ardından **Logo yükle** (storage `org-logos`).
  Beklenen: ikisi de başarılı. Bu adım Step 14'ün (P7) ön koşuludur — logo yüklendikten
  SONRA P7 tekrar koşulur.
  Negatif kanıt (isteğe bağlı, psql ile): `organizations.status` gibi listede OLMAYAN bir
  kolona `authenticated` UPDATE'i **42501** almalıdır (G38 §4 madde 1.6 emsali).

- [ ] **Step 31 — D13 · Çocuk fotoğrafı yükleme (storage'a dokunulmadı kanıtı).**
  Yol: `/children/:childId` → fotoğraf yükle (bucket `child-photos`, EF `manage-media`
  üzerinden imzalı yükleme).
  Beklenen: yükleme başarılı, fotoğraf görüntüleniyor. (G40 `storage` şemasının nesne
  ayrıcalıklarına DOKUNMADI — spec §2.4.)

- [ ] **Step 32 — D14 · `/on-kayit` akışı (kimliksiz EF, `service_role`).**
  Ön koşul: `/settings/prereg` ekranından ön-kayıt **açık** (`is_open=true`) yapılır.
  Yol: gizli sekmede `http://localhost:5173/on-kayit` → okul kodu → `/on-kayit/form` →
  formu gönder.
  Beklenen: başvuru alındı ekranı. (EF `public-prereg` `service_role` ile yazar; anon'un
  tablo grant'ı olmaması akışı ETKİLEMEMELİDİR.)

- [ ] **Step 33 — D15 · `/dogrula` akışı (kimliksiz doğrulama).**
  Yol: gizli sekmede `http://localhost:5173/dogrula` → geçerli bir kura/başvuru kodu gir.
  Beklenen: doğrulama sonucu ekranı; `42501` YOK.

- [ ] **Step 33b — D15b · `/invite/:token` ön izleme ekranı (kimliksiz).**
  Yol: gizli sekmede `http://localhost:5173/invite/<gecerli-token>` (token psql ile
  `invitations`tan alınır).
  Beklenen: okul adı + rol + durum çiziliyor; konsolda `42501` YOK. (P4 curl prob'unun ürün
  karşılığı — spec §4.4 kalemi.)

- [ ] **Step 34 — D16 · Platform paneli 5 ekran.**
  Ön koşul: `padmin-duman@ornek.local` (G38 §4 kalıbı) ile giriş.
  Yol ve beklenen: `/admin` (özet kartlar dolu) · `/admin/organizations/:id` (5 sekme açılıyor,
  G39 "İşlem Geçmişi"/"Kullanım" sekmeleri dahil) · `/admin/requests` (talep kuyruğu) ·
  `/admin/support` (destek kuyruğu) · `/admin/audit` (denetim listesi + filtreler).
  Beklenen: beşi de veri çiziyor — hepsi DEFINER RPC'lerle çalışır, G40'ın `authenticated`
  tablo revoke'undan ETKİLENMEZ.

- [ ] **Step 35 — D17 · G38 destek oturumu başlat + okul onayı.**
  Yol: `padmin` → `/admin/organizations/:id` → **Destek oturumu** → gerekçe + "Düzenleme izni
  isteyeceğim" → başlat; ikinci sekmede `demo-mudur` → `/settings/support` → **Düzenleme izni
  ver**; padmin şeridinde "Düzenleme açık" görünür; okul **Oturumu sonlandır**.
  Beklenen: G38 §5 turundaki 1-16 numaralı davranışların aynısı; RLS-enjeksiyon çalışıyor,
  `42501` YOK.

- [ ] **Step 36 — Temizlik.**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 db reset`
  Expected: tüm migration'lar (165 + G40 = 166) hatasız uygulanır, seed koşar; duman
  fikstürleri (padmin bayrağı, ikinci okul, ön-kayıt açıklığı, test kayıtları) gider.
  Ardından dev sunucusu durdurulur.

**F. Rapor**

- [ ] **Step 37 — Rapor dosyasını yaz.**
  Dosya: `e:\Proje\Kayıt\.superpowers\sdd\40-grant-paritesi\task-3-report.md`
  (dizin yoksa oluşturulur; `.gitignore:14` gereği commit EDİLMEZ).
  **TAM şablon (bölüm başlıkları ve tablo iskeletleri birebir; `…` yerleri gerçek çıktıyla
  doldurulur):**
  ```markdown
  # G40 Task 3 — Doğrulama raporu (el dumanları + ACL sayımları + Katman A kanıtı)

  **Tarih:** …  · **Dal:** `dev` · **HEAD:** … (Task 2 commit'i)
  **Ortam:** Supabase CLI `2.116.0` (pinli), yerel yığın `http://127.0.0.1:54321`,
  `npm run dev` `http://localhost:5173`, Postgres 17 / pgTAP 1.3.3.
  **Kapsam:** kod/commit YOK — yalnız ölçüm ve duman.

  ## 1. Ön koşullar

  | Ön koşul | Durum |
  |---|---|
  | `npx -y supabase@2.116.0 start` (edge_runtime `Up`) | … |
  | `supabase_migrations.schema_migrations` ucu `20260828260000` | … |
  | `npm run dev` ayakta | … |
  | Demo kullanıcılar (`seed.sql:4`, şifre `DemoOkul2026!`) | … |
  | G38 kalıbı padmin fikstürü (`padmin-duman@ornek.local` + 2. okul) | … |

  ## 2. Anon prob'ları (curl)

  | # | Prob | Beklenen | Gerçekleşen |
  |---|---|---|---|
  | P1 | `GET /functions/v1/health` | 200 `{"ok":true,…}` | … |
  | P2 | `GET /rest/v1/plans?select=code&limit=3` | 200 + satırlar | … |
  | P3 | `GET /rest/v1/children?select=id&limit=1` | 401/403 + `42501 permission denied for table children` | … |
  | P4 | `POST /rest/v1/rpc/get_invitation_preview` | 200 `[]` | … |
  | P5 | `POST /rest/v1/rpc/role_can` | 200 `true`/`false` | … |
  | P6 | `POST /rest/v1/rpc/current_org_ids` | 404 `PGRST202` **ya da** 401/403 `42501` | … |
  | P7 | `GET /storage/v1/object/public/org-logos/<yol>` | 200 (gerçek logo) · 400 + `NoSuchKey` (uydurma yol) | … |
  | P8 | `POST /storage/v1/object/list/org-logos` (anon policy zinciri — C1 kapısı) | 200 `[]`; `permission denied for function` ÇIKARSA C1 gerçekleşti | … |

  ## 3. Test sayıları (Task 1 koşusundan taşınır)

  | Ölçüm | Sonuç |
  |---|---|
  | pgTAP dosya (`tests/database/*.sql`) | … (89 + `95_g40` = 90) |
  | pg_prove toplam (+ `tests/veli_portali.sql`) | **Files=91** |
  | Toplam assert | **Tests=…** (beklenen 4223) |
  | Sonuç | **PASS — 0 kırmızı** |
  | `95_g40_grant_paritesi.sql` `plan(N)` | … (beklenen 32) |
  | vitest | 243 dosya / 4300 test (G39 tabanı — DEĞİŞMEZ) |
  | lint / build / bundle | … / … / … KB / 260.00 KB |

  ## 4. ACL sayımları — önce / sonra

  "Önce" sütunları ölçümdür, tahmin değildir: **canlı** değerler spec §1.2'den
  (`anaokulu-prod`, 2026-08-27, migration ucu `20260827160000`), **yerel** değerler
  planın §Ö tablosundan (2026-08-27, d1174b02, migration uygulanmadan).

  | § | Ölçüm | Canlı (önce) | Yerel (önce) | Yerel (sonra) | Hedef |
  |---|---|---|---|---|---|
  | S1 | `anon` etkin EXECUTE | 74 / 154 | 78 / 182 | … | **2** |
  | S2b | `anon` etkin SELECT | — | 45 / 72 | … | **1** (`plans`) |
  | S2b | `anon` etkin INSERT | 42 / 66 | 44 / 72 | … | **0** |
  | S3b | `authenticated` etkin INSERT | 56 / 66 | 58 / 72 | … | **9 tablo** |
  | S3b | `authenticated` TRIGGER∨REFERENCES∨MAINTAIN | 59 | 59 / 72 | … | **0** |
  | S4 | `authenticated` kolon UPDATE | — | `organizations` × 5 | … | **6** (`organizations` × 5 + `profiles.full_name`) |
  | S5 | `PUBLIC` EXECUTE | — | 22 / 182 | … | **0** |
  | S6 | sequence anon/auth satırı | — | 12 | … | **0** |
  | S7 | `pg_default_acl` sızıntısı (r/f/S) | yerelle aynı | 16 / 2 / 6 | … | **0 / 0 / 0** |
  | S8 | 5 fonksiyonda `service_role` EXECUTE | — | 5/5 `t` | … | **5/5 `f`** |
  | S9 | 11 policy fonksiyonunda `authenticated` doğrudan EXECUTE | — | 11/11 `t` | … | **11/11 `t`** |
  | S10 | `public` sahipliği | §7'de ölçülecek | 327 + 182, %100 `postgres` | … | %100 `postgres` |

  **S1b — `anon` EXECUTE'u kalan fonksiyonların TAM listesi:** …
  **S3 — `authenticated` yazma haklarının TAM listesi:** …

  ### 4.1 Katman A hassasiyet kanıtı (geri alınmış transaction)

  | Ölçüm | Önce (migration'sız) | Sonra | Yorum |
  |---|---|---|---|
  | `tablo/anon/SELECT` | `t` | … | Katman A tabloda ÇALIŞIYOR |
  | `tablo/anon/INSERT` | `t` | … | |
  | `tablo/authenticated/SELECT` | `t` | … | |
  | `tablo/authenticated/INSERT` | `t` | … | |
  | `tablo/authenticated/TRUNCATE` | `t` | … | |
  | `sequence/anon/USAGE` | `t` | … | Katman A sequence'te ÇALIŞIYOR |
  | `sequence/authenticated/USAGE` | `t` | … | |
  | `fonksiyon/anon/EXECUTE` | `t` | **`t` (BEKLENEN)** | Katman A fonksiyonda NO-OP; kapı bekçi 95'in 14 numaralı assert'i (spec §4.2 iddia grubu 4) + CLAUDE.md üçlü-revoke kuralı |
  | `proacl` | `{=X,postgres=X,anon=X,authenticated=X,service_role=X}` | … | anon/authenticated gitti, `=X` (PUBLIC) kaldı |
  | `relacl` | `{postgres=arwdDxtm,anon=arwdDxtm,authenticated=arwdDxtm,service_role=arwdDxtm}` | … | yalnız `postgres` + `service_role` |
  | `temizlik dogrulama` | 0 | 0 | rollback nesneleri sildi |

  ## 5. El dumanları (spec §4.4 — HER kalem)

  | # | Kalem | Yol / ekran | Dokunulan grant | Sonuç |
  |---|---|---|---|---|
  | D1 | Mesaj Merkezi canlı akış | `/messages` × 2 sekme | `messages` SELECT + Realtime | … |
  | D2 | Yoklama kaydet + değiştir | `/attendance` | `attendance` I/U | … |
  | D3 | Günlük rapor kaydet + değiştir | `/reports/new` | `daily_reports` I/U | … |
  | D4 | Duyuru oluştur + sil (soft; DÜZENLEME ekranı YOK) | `/announcements/new`, `/announcements` | `announcements` I/U | … |
  | D5 | Şablon oluştur + sil | `/announcements/new` → Şablon Kütüphanesi | `announcement_templates` I/D | … |
  | D6 | Etkinlik oluştur/düzenle/sil | `/calendar` | `events` I/U/D | … |
  | D7 | Sınıf oluştur + düzenle | `/classes` | `classes` I/U | … |
  | D8 | Öğretmen ata + kaldır | `/classes/:classId` | `class_teachers` I/D | … |
  | D9 | Kampüs oluştur/düzenle/pasife al | `/settings/locations` | `locations` I/U | … |
  | D10 | Personel↔kampüs ata + kaldır | `/settings/locations` → Personel Ataması | `user_locations` I/D | … |
  | D11 | Profil adı güncelle | `/settings/profile` | `profiles(full_name)` U | … |
  | D12 | Okul künyesi + logo | `/settings/organization` | `organizations` 5 kolon U + storage | … |
  | D13 | Çocuk fotoğrafı yükleme | `/children/:childId` | storage (dokunulmadı) | … |
  | D14 | `/on-kayit` başvuru | `/on-kayit`, `/on-kayit/form` | EF `service_role` | … |
  | D15 | `/dogrula` doğrulama | `/dogrula` | kimliksiz | … |
  | D15b | `/invite/:token` ön izleme ekranı | `/invite/<token>` | anon `get_invitation_preview` EXECUTE | … |
  | D16 | Platform paneli 5 ekran | `/admin`, `/admin/organizations/:id`, `/admin/requests`, `/admin/support`, `/admin/audit` | DEFINER RPC | … |
  | D17 | Destek oturumu başlat + okul onayı | `/admin/organizations/:id` + `/settings/support` | DEFINER RPC + enjeksiyon | … |

  **Konsol:** G40 kaynaklı `42501` / `permission denied` hatası: … (hedef **0**).
  **Ekran görüntüleri:** `.playwright-mcp/g40-duman/` — …

  ## 6. Sorunlar / sapmalar

  - …  (yoksa: "Sapma YOK.")

  ## 7. Temizlik

  - `npx -y supabase@2.116.0 db reset` koşuldu, DB pristine: … · dev sunucusu durduruldu: …
  ```

- [ ] **Step 38 — Commit YOK; ağacın temiz olduğunu doğrula.**
  Run: `cd "e:/Proje/Kayıt" && git status --short`
  Expected: BOŞ (rapor `.superpowers/` altındadır ve `.gitignore:14` ile izlenmez;
  `.playwright-mcp/` da izlenmez). Repo dosyası değişmişse geri alınır.

---

### Task 4: Dokümantasyon + kapanış raporu

**Files:** Modify `teknik-mimari.md` (§4.4 CLI satırı · **YENİ §4.6** · §11.2 işaretçisi ·
§12.1 ve §12.2 CLI satırları · §19 karar satırı) · Create `docs/audit/40-grant-paritesi.md` ·
Modify `docs/plans/40-grant-paritesi.md` (Global Constraints'te **tek** satır) ·
Modify `docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md` (§2 `role_can`
paragrafında **tek** düzeltme — spec de tek doğru kaynaktır).

**Interfaces**

- **Consumes:**
  - Task 1: migration dosya adı `20260828260000_g40_grant_paritesi.sql`, bekçi dosya adı
    `95_g40_grant_paritesi.sql` ve bekçinin gerçek `plan(N)` sayısı; pgTAP `Files=91` /
    `Tests=<gerçek>`.
  - Task 2: `$SUPABASE_CLI` job-env sözleşmesi + CLAUDE.md'deki üç kural (doküman metni
    bunlara atıf yapar) + Step 12(c)'nin YAML devir cümlesi.
  - Task 3: `task-3-report.md` §3/§4/§4.1/§5/§6 → bu görevde raporun §3/§4/§5/§6'sına AYNEN
    taşınır (yeniden ölçüm YOK).
- **Produces:**
  - `docs/audit/40-grant-paritesi.md` §1-§6 dolu, **§7 başlığı boş iskelet** → Task 5 doldurur.
  - `teknik-mimari.md` §4.6 = grant modelinin tek doğru kaynağı (CLAUDE.md ve bekçi 95 buraya
    atıf yapar).
- **Kapsam dışı (DOKUNMA):** `teknik-mimari.md:5618` (§20 Aşama-15 söküm kaydı — "kökten
  koşar" cümlesi *yer* hakkındadır, tarihsel kayıttır) · `docs/plans/*.md` içindeki eski
  `npx supabase` atıfları · `supabase/tests/database/75_g27_medya_acl.sql` başlığındaki
  "yerel imajda `anon` zaten yetkili değil" yorumu (test dosyasıdır, Task 1'in kapsamıdır ve
  Task 1 onu DEĞİŞTİRMEZ; tarihçesi §4.6'da anlatılır).

**Not (BAĞLAYICI) — satır sonları:** `teknik-mimari.md`, `docs/plans/40-grant-paritesi.md` ve
`docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md` çalışma ağacında **CRLF**'tir
(`git config core.autocrlf = true`; git index'te LF). Bu yüzden **Write DEĞİL Edit kullanılır** —
tüm dosyayı yeniden yazmak sahte bir "her satır değişti" diff'i üretir. Edit'ten önce dosya
Read ile açılır ve `old_string` dosyadan KOPYALANIR (elle yeniden yazılmaz). Yeni yaratılan
`docs/audit/40-grant-paritesi.md` bu kuralın dışındadır (Write ile yazılır).

---

#### Adımlar

- [ ] **Step 1 — Temiz ağaç.**
  Run: `cd "e:/Proje/Kayıt" && git status --short && git log --oneline -2`
  Expected: BOŞ; son commit `chore(ci): … (G40 Task 2)`.

- [ ] **Step 2 — `teknik-mimari.md` §4.4: CI komut satırını pine hizala.**
  Dosya: `teknik-mimari.md` (blok METİNLE bulunur; yön göstergesi satır 332-333).
  **ESKİ (birebir):**
  ```markdown
  Testler pgTAP'tadır (`supabase/tests/database/`) ve **CI'da fiilen koşar**
  (`saas-ci.yml` → `npx supabase start && npx supabase test db`); kırmızıda merge yapılmaz.
  ```
  **YENİ (birebir):**
  ```markdown
  Testler pgTAP'tadır (`supabase/tests/database/`) ve **CI'da fiilen koşar**
  (`saas-ci.yml` → `npx -y $SUPABASE_CLI start && npx -y $SUPABASE_CLI test db`; sürüm pini
  `jobs.ci.env.SUPABASE_CLI: supabase@2.116.0` — G40, §4.6); kırmızıda merge yapılmaz.
  ```

- [ ] **Step 3 — `teknik-mimari.md`: YENİ §4.6 alt bölümünü ekle.**
  Konum: §4.5'in SON paragrafından sonra, `---` ve `## 5. Üyelik, Roller ve Yetkiler`
  satırlarından ÖNCE (blok METİNLE bulunur; yön göstergesi satır 376-380). Aşağıdaki ESKİ
  metin dosyada **tam 1 kez** geçer (doğrulandı) — arama/değiştirme çapası budur.
  **ESKİ (birebir — 5 satır):**
  ```markdown
  sırasında) veritabanı tetikleyicisi zorunlu kılar.

  ---

  ## 5. Üyelik, Roller ve Yetkiler
  ```
  **YENİ (birebir — ESKİ 5 satırın TAMAMININ yerine):**
  ```markdown
  sırasında) veritabanı tetikleyicisi zorunlu kılar.

  ### 4.6 Grant modeli — Data API ayrıcalıkları (G40, 2026-08-28)

  RLS "hangi SATIRI" görebileceğini söyler; **grant** "tabloya/fonksiyona HİÇ dokunabilir
  misin"i söyler. İkisi ayrı katmandır ve G40'a kadar ikinci katman Supabase'in platform
  varsayılanlarına bırakılmıştı. `20260828260000_g40_grant_paritesi.sql` bunu kapalı bir
  modele çekti; kalıcı kapı `supabase/tests/database/95_g40_grant_paritesi.sql`'dir.

  **Hedef model (kapalı liste — genişletme migration + bekçi güncellemesi ister):**

  | Rol | İlke | İstisnalar |
  |---|---|---|
  | `anon` | `public` şemasında HİÇBİR hak | `select on plans` · `execute on get_invitation_preview(text)` · `execute on role_can(text,text)` (+ sigorta `usage on schema public`) |
  | `authenticated` | Tablolarda **yalnız SELECT**; `insert/update/delete` yanında `truncate/references/trigger/maintain` da alınmıştır; sequence'larda hak yok; fonksiyon EXECUTE'una G40 DOKUNMAZ (§4.2 md.8'in üçlü-revoke sözleşmesi sürer) | 11 kalemlik yazma izin listesi: `attendance` I/U · `daily_reports` I/U · `announcements` I/U · `announcement_templates` I/D · `events` I/U/D · `classes` I/U · `class_teachers` I/D · `locations` I/U · `user_locations` I/D · `organizations` UPDATE(`name,phone,address,city,logo_url`) · `profiles` UPDATE(`full_name`) |
  | `service_role` | Supabase varsayılanına dayanır (repo sözleşmesi) | 5 RPC-içi yardımcıda nokta atışı EXECUTE revoke: `lottery_shuffle`, `effective_feature`, `cancel_attendance_alert`, `save_alert_rules`, `save_alert_template` |
  | `PUBLIC` | Hiçbir `public` fonksiyonunda EXECUTE yok | — |

  `authenticated`'ın **tablo-seviyesi SELECT'i olmayan 7 tablosu** modelin canlı örneğidir ve
  tablo-seviyesine YÜKSELTİLMEZ: hiç hakkı olmayan `mfa_recovery_codes` + `purge_queue`, ve
  yalnız KOLON-seviyesi SELECT taşıyan `guardians` · `payments` · `subscriptions` · `drivers` ·
  `prereg_submissions`.

  **Yeni nesne kuralı (CLAUDE.md ile aynı, bağlayıcı):** `alter default privileges for role
  postgres in schema public` sayesinde yeni **tablo ve sequence**'lar "kimse erişemez" DOĞAR —
  gereken hak açıkça `grant` edilir. Yeni **fonksiyon doğamaz:** PostgreSQL'in kablolu
  varsayılanı `acldefault('f', owner) = {=X/owner, owner=X/owner}` nesne yaratılırken
  `pg_default_acl` ile BİRLEŞTİRİLİR ve `alter default privileges … revoke execute on functions
  from public` bu girdiyi kaldıramaz (beş varyant denendi, hepsinde `has_function_privilege
  ('anon', …) = true`). Bu yüzden fonksiyon yaratan HER migration
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` üçlüsünü yazmak
  ZORUNDADIR; tek zorlayıcı kapı bekçi 95'in 14 numaralı assert'idir (spec §4.2 iddia grubu 4).

  ⚠ **Kuralın kapsamı:** yalnız `public` şeması ve yalnız `postgres` sahipliğindeki nesneler
  için geçerlidir. `pg_default_acl`'de `postgres|storage` (r/f/S) ve `supabase_admin|public`
  (r/f/S) satırları sızıntıyı sürdürür — birincisine G40 bilinçli dokunmadı (spec §2.4 kapsam
  kararı), ikincisini `postgres` değiştiremez (`permission denied to change default
  privileges`). Bekçi 95'in 1 numaralı assert'i yalnız `defaclrole='postgres'` + `public`
  satırlarını ölçer; `public`'te başka sahiple doğan bir nesneyi 3 ve 4 numaralı assert'ler
  (Katman A ön koşulu: sahiplik %100 `postgres`), sızıntılı hakkı ise 5/7/8/14/19 numaralı
  assert'ler yakalar.

  **Ölçüm dersi — `function_privs_are` yetersizdir.** pgTAP'in `function_privs_are` /
  `table_privs_are` yardımcıları **etkin** yetkiyi (`has_*_privilege`) ölçer; `PUBLIC` üzerinden
  gelen hakkı doğrudan grant'tan ayıramaz. Bekçi 95 bu yüzden `aclexplode` + `pg_default_acl`
  üzerinden **küme eşitliği** kurar ve NULL-güvenli kalıbı kullanır:
  `coalesce(p.proacl, acldefault('f'::"char", p.proowner))` /
  `coalesce(c.relacl, acldefault((case when c.relkind='S' then 's' else 'r' end)::"char",
  c.relowner))`. `aclexplode(NULL)` sıfır satır döner, oysa NULL ACL "kablolu varsayılan"
  demektir ve fonksiyonlarda o varsayılan PUBLIC EXECUTE'tur. `"char"` cast'ı `case … end`
  ifadesinde zorunludur (o ifade `text` döner; tek overload `acldefault("char", oid)`'dir);
  düz literalde cast'sız da çalışır, tutarlılık için her yerde yazılır.

  **`revoke … from public` ≠ `revoke … from anon`.** `PUBLIC` bir sözde-roldür; `anon` ve
  `authenticated` AYRI grantee'lerdir. Repodaki migration'ların çoğu yalnız `from public`
  yazdığı için Supabase'in default-privilege'ları `anon`/`authenticated`'a **doğrudan** grant
  bırakmayı sürdürüyordu.

  **Policy'den çağrılan fonksiyon = çağıran rolün EXECUTE'u ZORUNLU.** Policy ifadesi çağıran
  rolün ayrıcalıklarıyla değerlendirilir; fonksiyon çağrısı için EXECUTE denetlenir ve hak
  yoksa policy "false" vermez, `42501 permission denied for function` ile ÇÖKER. Trigger
  ateşlemesi ise EXECUTE grant'ı GEREKTİRMEZ (EXECUTE'u tamamen alınmış bir trigger fonksiyonu
  çalışmayı sürdürdü). Bu yüzden 11 fonksiyonda `authenticated` DOĞRUDAN EXECUTE'u kilitlidir,
  asla revoke edilmez ve yeniden yaratılırlarsa açıkça yeniden grant edilir: `role_can`,
  `current_role`, `current_org_ids`, `current_location_ids`, `current_guardian_child_ids`,
  `current_teacher_child_ids`, `current_teacher_class_ids`, `user_can_access_location`,
  `mfa_dogrulanmis_faktor_var`, `destek_yazma_engelli`, `guardian_sees_class_on`. Aynı gerekçe
  `anon`'un `role_can` istisnasının da nedenidir: 209 policy'nin ~44'ü `role_can`'i doğrudan
  çağırır ve bu policy'lerin rolü `{public}`'tir (anon dahil); `storage.objects` üzerindeki 16
  policy'nin 13'ü de `public` fonksiyonlarına bağlıdır. **`storage` şemasının nesne
  ayrıcalıkları G40 kapsamı dışıdır.** `authenticated` için koruma
  TAMDIR (11 fonksiyonun DOĞRUDAN EXECUTE'u kilitlidir). **`anon` için DEĞİLDİR:** `{public}`
  rollü storage policy'leri `role_can` dışında `"current_role"(uuid)`,
  `current_teacher_child_ids()`, `current_guardian_child_ids()` ve `current_org_ids()` de
  çağırır; bunlar `anon`'dan alındığı için `anon`'un `storage.objects` sorgusu "boş küme"
  yerine `42501 permission denied for function` ile ÇÖKER (ölçüldü). Bugün uygulamada
  `anon`'un storage sorgusu yoktur (`getPublicUrl` istemci-tarafıdır); bu **bilinçli kabul
  edilmiş bir kenar durumdur**. `anon` storage yüzeyi ileride kullanılacaksa ya bu dört
  EXECUTE grant'ı eklenmeli ya da `anon`'un `storage.objects` grant'ı alınmalıdır.
  Kalıcı kayıt: bekçi 95'in 27 numaralı assert'i ("C1 KAYDI").

  **Test kalıbı — "test-içi grant".** Gerçek ACL'de artık bulunmayan bir hakkın RLS/trigger
  semantiğini kanıtlayan pgTAP assert'leri, ilgili bölümün başına yazılan
  `grant insert on public.children to authenticated;` gibi **transaction-içi** bir grant'la
  korunur (dosyalar `begin; … rollback;` sarmalıdır, kalıcı ACL'ye sızıntı olmaz ve RLS +
  trigger semantiği birebir korunur). **`set local role postgres` KULLANILMAZ:** `postgres` 70
  tablonun sahibidir ve `rolbypassrls = t` taşır — o rol altında RESTRICTIVE policy ve kolon
  kilidi assert'leri sessizce yanlış-yeşile döner. `'42501', null` çevirisi ise YALNIZ
  "yazamaz" iddiasının kendisi ACL'ye devredilebiliyorsa kullanılır; RLS/trigger iddiası
  taşıyan hiçbir assert çevrilmez.

  **Tarihçe — G27'nin "yerel imajda yok" cümlesi.** 2026-08-18'de G27 (`docs/audit/
  27-guvenlik-kritik.md` §3b, `supabase/tests/database/75_g27_medya_acl.sql` baş yorumu)
  "yerel imajda hosted default-privilege mekanizması yoktur; revoke'lar yerelde no-op'tur —
  tek geçerli kanıt prod katalog sorgusudur" diye kayda geçmişti. O cümle **yazıldığı gün
  doğruydu**; 2026-08-26'da CLI 2.116.0 `api.auto_expose_new_tables` varsayılanını `false →
  true` çevirip `LEGACY_START_REVOKE_API_PRIVILEGES_SQL` bloğunu koşmayı bıraktığı için
  **yerel yığın ilk kez canlıyı taklit etmeye başladı** ve 31 pgTAP dosyası kırmızıya döndü.
  G40'tan sonra cümle geçersizdir: yerel ölçüm artık canlının vekilidir, ama **canlı katalog
  sorgusu yine de deploy sonrası zorunlu kanıttır** (yerel ↔ canlı sahiplik farkı olabilir —
  §7 sahiplik prob'u). Eski yorumlar tarihsel kayıt olarak DEĞİŞTİRİLMEDİ.

  **Kilit ve süre:** GRANT/REVOKE yalnız `pg_class`/`pg_proc`/`pg_attribute` katalog satırını
  günceller, hedef tabloda ilişki kilidi ALMAZ (`revoke insert on children` sonrası `children`
  için `pg_locks` 0; karşılaştırma `alter table … add column` → `AccessExclusiveLock`).

  **Sıra LOAD-BEARING:** tablo-seviyesi `revoke update`, o tablonun `pg_attribute.attacl`
  kolon grant'larını da siler. `organizations`'ın G38 kolon kilidi ve `profiles(full_name)`
  bu yüzden aynı transaction'da **revoke'tan SONRA** yeniden grant edilir.

  ---

  ## 5. Üyelik, Roller ve Yetkiler
  ```

- [ ] **Step 4 — `teknik-mimari.md` §11.2: grant kapısı işaretçisini ekle.**
  Dosya: `teknik-mimari.md` (blok METİNLE bulunur; yön göstergesi satır 4540-4542).
  **ESKİ (birebir):**
  ```markdown
  ### 11.2 Ekran ekran veri ihtiyaçları

  #### 2 · Kayıt (okul açma) — `/register`
  ```
  **YENİ (birebir):**
  ```markdown
  ### 11.2 Ekran ekran veri ihtiyaçları

  > **Grant kapısı (G40, §4.6):** aşağıdaki ekranların `authenticated` kimliğiyle DOĞRUDAN
  > yazdığı tablolar **kapalı bir izin listesindedir** (`attendance`, `daily_reports`,
  > `announcements`, `announcement_templates`, `events`, `classes`, `class_teachers`,
  > `locations`, `user_locations`, `organizations`'ın 5 kolonu, `profiles.full_name`).
  > Listede olmayan bir tabloya doğrudan `.insert()/.update()/.delete()` yazan YENİ bir ekran
  > **RLS'e HİÇ ULAŞMADAN** `42501 permission denied` alır. Böyle bir ihtiyaçta iki meşru yol
  > vardır: yazmayı bir SECURITY DEFINER RPC'ye ya da Edge Function'a taşımak, ya da §4.6'daki
  > izin listesini migration'la genişletmek (bekçi 95 aksi halde kırmızıdır).

  #### 2 · Kayıt (okul açma) — `/register`
  ```

- [ ] **Step 5 — `teknik-mimari.md` §12.1: CI adım listesindeki komutu pine hizala.**
  Dosya: `teknik-mimari.md` (blok METİNLE bulunur; yön göstergesi satır 4891-4893).
  **ESKİ (birebir):**
  ```markdown
    başlıklarını kilitler, §12.4) → **`npx supabase start && npx supabase test db`**
    (kökten, `working-directory: .`; pgTAP kiracı izolasyonu — §4.4'ün CI kapısı; bu adım
    şablondan ASLA düşürülmez).
  ```
  **YENİ (birebir):**
  ```markdown
    başlıklarını kilitler, §12.4) → **`npx -y $SUPABASE_CLI start && npx -y $SUPABASE_CLI test db`**
    (kökten, `working-directory: .`; pgTAP kiracı izolasyonu — §4.4'ün CI kapısı; bu adım
    şablondan ASLA düşürülmez). **Sürüm pini (G40):** `jobs.ci.env.SUPABASE_CLI:
    supabase@2.116.0` — üç workflow'da AYNI değer, yükseltme bilinçli tek commit (§4.6).
  ```

- [ ] **Step 6 — `teknik-mimari.md` §12.2: deploy adımındaki komutu pine hizala.**
  Dosya: `teknik-mimari.md` (blok METİNLE bulunur; yön göstergesi satır 4907-4910).
  **ESKİ (birebir):**
  ```markdown
  - `npm ci` + `npm run build` **`working-directory: apps/web`**; ardından kökten
    `npx supabase link/db push/functions deploy` (SUPABASE_* secret'ları) ve
    `npx netlify deploy --prod --dir=apps/web/dist --no-build` (NETLIFY_* secret'ları —
    YENİ site, ilkadim DEĞİL).
  ```
  **YENİ (birebir):**
  ```markdown
  - `npm ci` + `npm run build` **`working-directory: apps/web`**; ardından kökten
    `npx -y $SUPABASE_CLI link/db push/secrets set/functions deploy` (SUPABASE_* secret'ları;
    **dört çağrının dördü de** `jobs.deploy.env.SUPABASE_CLI: supabase@2.116.0` pinini
    kullanır — G40, §4.6) ve
    `npx netlify deploy --prod --dir=apps/web/dist --no-build` (NETLIFY_* secret'ları —
    YENİ site, ilkadim DEĞİL).
  ```

- [ ] **Step 7 — `teknik-mimari.md` §19: karar satırı ekle.**
  Dosya: `teknik-mimari.md` (blok METİNLE bulunur; yön göstergesi satır 5546-5548).
  Emsal: aynı tablodaki üç `2026-08-18 | **G27 (n/3) …**` satırı (ACL kararları §19'a yazılır).
  **ESKİ (birebir — çapanın son satırı + boş satır + ayraç):**
  ```markdown
  kontrolü (G34 F4) yeni sayfa eklendiğinde unutulabiliyordu; tek merkezi guard sızıntı riskini yapısal olarak kapatır — davranış (sessiz yönlendirme) bilinçli tercih, hata mesajı DEĞİL |

  ---
  ```
  **YENİ (birebir):**
  ```markdown
  kontrolü (G34 F4) yeni sayfa eklendiğinde unutulabiliyordu; tek merkezi guard sızıntı riskini yapısal olarak kapatır — davranış (sessiz yönlendirme) bilinçli tercih, hata mesajı DEĞİL |
  | 2026-08-28 | **G40 — `public` şemasının Data API grant modeli kapalı listeye çekildi** (§4.6, `20260828260000_g40_grant_paritesi.sql`): `anon` 3 istisna + `role_can`; `authenticated` yalnız SELECT + 11 kalemlik yazma izin listesi; yeni tablo/sequence "kimse erişemez" doğar (`alter default privileges for role postgres`); yeni fonksiyon doğAMAZ → her fonksiyon migration'ında üçlü revoke ZORUNLU, kapı `supabase/tests/database/95_g40_grant_paritesi.sql`. Supabase CLI üç workflow'da `supabase@2.116.0`'a pinlendi (8 çağrı) | Kök neden: CLI 2.116.0 `api.auto_expose_new_tables` varsayılanını `false → true` çevirip yerel `LEGACY_START_REVOKE_API_PRIVILEGES_SQL` bloğunu koşmayı bıraktı — yerel yığın ilk kez canlıyı taklit etti ve 31 pgTAP dosyası kırmızıya döndü. Ölçüm canlıda da doğrulandı (`anon` 74/154 fonksiyonda EXECUTE, 42/66 tabloda INSERT; `authenticated` 59 tabloda TRIGGER/REFERENCES/MAINTAIN). Fiili veri sızıntısı ÖLÇÜLMEDİ (RLS ikinci hat olarak tuttu) — kaybolan şey savunma derinliği ve testlerin ölçebilirliğiydi; tek gerçek yetki açığı `anon`'un tablo-SELECT'inin `authenticated`'a kapalı 7 PII kolonunu kapsamasıydı |

  ---
  ```

- [ ] **Step 8 — `teknik-mimari.md` doğrulaması.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && grep -n 'npx supabase' teknik-mimari.md && \
  grep -n '### 4.6 Grant modeli\|Grant kapısı (G40, §4.6)\|G40 — `public` şemasının Data API' teknik-mimari.md
  ```
  Expected: `npx supabase` **yalnız 1 satır** (satır ~5618, §20 tarihsel kaydı — bilinçli
  DEĞİŞMEZ); §4.6 başlığı 1 kez; §11.2 işaretçisi 1 kez; §19 satırı 1 kez.

- [ ] **Step 9 — Kapanış raporunu oluştur.**
  Dosya: `e:\Proje\Kayıt\docs\audit\40-grant-paritesi.md` — **TAM şablon** (§1-§6 doldurulur,
  §7 boş iskelet olarak bırakılır; `…` yerleri Task 1 ve Task 3 çıktılarıyla doldurulur):
  ````markdown
  # 40 — Grant Paritesi (Data API ayrıcalık modeli) Kapanış Raporu

  **Tarih:** 2026-08-28 · **Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev
  kendi commit'i, push YOK).
  **Spec:** `docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md`
  **Plan:** `docs/plans/40-grant-paritesi.md` (Task 1-5)
  **Öncül:** `docs/audit/39-denetim-kullanim.md` §6(c) "Ortam sürüklenmesi — pin'siz Supabase CLI"

  ---

  ## 1. Kapsam ve kanıt zinciri

  ### 1.1 Kök neden

  `npx supabase` sürüme sabitlenmediği için yerel yığın 2026-08-26'da CLI **2.114.0 →
  2.116.0**'a atladı. 2.116.0, `api.auto_expose_new_tables` bayrağının varsayılanını
  `false → true` çevirdi; bayrak unset/true iken CLI `supabase start` / `db reset` sırasında
  koştuğu `LEGACY_START_REVOKE_API_PRIVILEGES_SQL` bloğunu hiç çalıştırmıyor. Supabase
  postgres imajının başlangıç şeması `public` şemasında `postgres` ve `supabase_admin`
  rolleri için varsayılan ayrıcalık (default privileges) tanımlar:

  ```
  pg_default_acl (public, owner postgres):
    r → postgres,anon,authenticated,service_role = arwdDxtm
    f → postgres,anon,authenticated,service_role = X
    S → postgres,anon,authenticated,service_role = rwU
  ```

  Eski CLI bu grant'ları yerelde geri alıyordu; yeni CLI almıyor. Repodaki migration'ların
  büyük kısmı yalnız `revoke … from public` yazdığı için (`PUBLIC` sözde-rolü ile `anon` AYRI
  grantee'lerdir) `anon`/`authenticated`'ın DOĞRUDAN grant'ı kalıyordu.

  ### 1.2 Canlı (prod) ölçüm — 2026-08-27, salt-okuma (BULGU KAYDI)

  `anaokulu-prod` (ref `xynjhmbloskdjfkeefjc`, migration ucu `20260827160000` = G34):

  | Ölçüm | Değer |
  |---|---|
  | `pg_default_acl` (public, postgres + supabase_admin) | yerelle **birebir aynı** |
  | `anon` EXECUTE alan fonksiyon | **74 / 154** |
  | `anon` INSERT alan tablo | **42 / 66** |
  | `authenticated` INSERT alan tablo | **56 / 66** |
  | `authenticated` TRIGGER/REFERENCES/MAINTAIN taşıyan tablo | **59** |
  | Örnek | `save_daily_reports` `anon=X`; `messages` `anon=arwdxtm`; `lottery_lock_draw` `anon=X` |

  **Çerçeve (dürüst):** fiili veri sızıntısı ÖLÇÜLMEDİ. 209 policy'nin kimlik gerektirmeyen
  tek istisnası `plans_select`'tir; INSERT `with_check`'lerinin tamamı `role_can`/`current_*`
  çağırır; RPC iç kapıları `yetkisiz` atar. Kaybolan şey **savunma derinliği** ve testlerin
  ölçebilirliğiydi. Tek yetki-düzeyi gerçek açık: `anon`'un tablo-seviyesi SELECT'inin,
  `authenticated`'a kapalı **7 PII kolonunu** kapsaması — `guardians.national_id`,
  `guardians.occupation`, `payments.note`, `payments.received_by`, `payments.restricted_at`,
  `subscriptions.note`, `subscriptions.seats` (G26/G30 kolon maskeleri yalnız
  `authenticated`'tan alınmıştı). Ayrıca `authenticated`'ın `MAINTAIN`'i kiracılar arası
  `vacuum full` DoS, `TRIGGER`'ı ortak tabloya trigger takma yüzeyi demekti (ikisi de yerelde
  ampirik olarak geçti).

  ### 1.3 Kapsam dışı (bilinçli)

  `storage` şemasının **nesne** ayrıcalıkları · `service_role` genel revoke ·
  `supabase_admin` default ACL'i (`postgres` değiştiremez — `permission denied to change
  default privileges`) · Realtime/GraphQL ayarları · TRUNCATE (zaten kapalıydı, bekçi
  korundu) · `supabase/config.toml`'a `auto_expose_new_tables` YAZILMADI (yerel prod-sadık
  kalsın diye; alan 2026-10-30'da kalkıyor, CLI pini yeterli).

  ## 2. Teslim

  | # | Teslim | Yol |
  |---|---|---|
  | 1 | Migration (Katman A + Katman B + istisnalar) | `supabase/migrations/20260828260000_g40_grant_paritesi.sql` |
  | 2 | Kalıcı bekçi (9 iddia grubu, `aclexplode` + NULL-güvenli) | `supabase/tests/database/95_g40_grant_paritesi.sql` |
  | 3 | Test-içi grant / `42501` düzeltmeleri | … dosya (liste §3) |
  | 4 | CLI pini (8 çağrı, 3 workflow) | `.github/workflows/saas-ci.yml` · `saas-deploy.yml` · `saas-e2e.yml` |
  | 5 | Kalıcı kurallar | `CLAUDE.md` (damga ucu · grant modeli · yerel CLI pini) |
  | 6 | Tek doğru kaynak | `teknik-mimari.md` §4.6 (+ §4.4, §11.2, §12.1, §12.2, §19) |
  | 7 | Bu rapor | `docs/audit/40-grant-paritesi.md` |

  **Commit'ler:** …

  ## 3. Test sayıları

  (Task 3 raporu §3'ten aynen.)

  | Ölçüm | Sonuç |
  |---|---|
  | pgTAP dosya (`tests/database/*.sql`) | 90 (89 + `95_g40_grant_paritesi.sql`) |
  | pg_prove toplam (+ `tests/veli_portali.sql`) | **Files=91** |
  | Toplam assert | **Tests=…** (beklenen 4223) |
  | Sonuç | **PASS — 0 kırmızı** (G39 kapanışındaki 31 dosya / 79 `not ok` KAPANDI) |
  | `95_g40_grant_paritesi.sql` `plan(N)` | … (beklenen 32) |
  | vitest | 243 dosya / 4300 test — G39 tabanı, DEĞİŞMEDİ |
  | lint / build | … |
  | bundle | … KB / 260.00 KB |

  **Düzeltilen 22 assert / 10 dosya (§4.1 üçüncü sınıf):** …
  (dosya · assert no · çözüm sınıfı: "test-içi grant" / "`'42501'` beklentisi")

  ⚠ Spec §4.1 "24 / 12" der. Fark `61_bulletins_rpc:13` ve `62_uyari_sema:122`'dir:
  simülasyon `role_can` anon istisnasını İÇERMİYORDU; migration onu içerdiği için bu iki dosya
  **kendiliğinden yeşildir ve DEĞİŞTİRİLMEMİŞTİR** (`git status --porcelain` ile kanıtlandı).

  ## 4. ACL sayımları — önce / sonra

  (Task 3 raporu §4 ve §4.1'den aynen; sorgular §S bloğu — `docs/plans/40-grant-paritesi.md`
  Task 3 içinde tam metin.)

  | § | Ölçüm | Canlı (önce) | Yerel (önce) | Yerel (sonra) | Dev prova (§7) |
  |---|---|---|---|---|---|
  | S1 | `anon` etkin EXECUTE | 74 / 154 | 78 / 182 | … | … |
  | S2b | `anon` etkin SELECT | — | 45 / 72 | … | … |
  | S2b | `anon` etkin INSERT | 42 / 66 | 44 / 72 | … | … |
  | S3b | `authenticated` etkin INSERT | 56 / 66 | 58 / 72 | … | … |
  | S3b | `authenticated` TRIGGER∨REFERENCES∨MAINTAIN | 59 | 59 / 72 | … | … |
  | S4 | `authenticated` kolon UPDATE | — | 5 | … | … |
  | S5 | `PUBLIC` EXECUTE | — | 22 / 182 | … | … |
  | S6 | sequence anon/auth satırı | — | 12 | … | … |
  | S7 | `pg_default_acl` sızıntısı (r/f/S) | yerelle aynı | 16 / 2 / 6 | … | … |
  | S8 | 5 fonksiyonda `service_role` EXECUTE | — | 5/5 `t` | … | … |
  | S9 | 11 policy fonksiyonunda `authenticated` doğrudan EXECUTE | — | 11/11 `t` | … | … |
  | S10 | `public` sahipliği | §7 | 327+182, %100 `postgres` | … | … |

  ### 4.1 Katman A hassasiyet kanıtı

  (Task 3 raporu §4.1 tablosu aynen.) **Kilit not:** `create function` ile doğan nesnede
  `PUBLIC EXECUTE` VARDIR ve bu BEKLENENDİR — Katman A fonksiyonlarda fiilen no-op'tur;
  koruma bekçi 95'in 14 numaralı assert'i (spec §4.2 iddia grubu 4) + CLAUDE.md'nin
  üçlü-revoke kuralıdır.

  ## 5. El dumanları (yerel)

  (Task 3 raporu §2 anon prob tablosu + §5 duman tablosu aynen.)

  ## 6. Kararlar / devir

  ### (a) Kararlar
  - K1 **tam sertleştirme** (kullanıcı) — kısmi/aşamalı revoke seçilmedi.
  - K2 **hosted `anaokulu-dev` provası** (kullanıcı) — canlıya doğrudan gidilmedi.
  - `role_can` `anon` istisnası KORUNDU (aksi halde 209 policy `42501` ile çöker).
  - **C1 kenar durumu bilinçli KABUL EDİLDİ** (inceleme A-C1): `role_can` istisnası `anon` için
    `storage.objects`'i korumaz — dört `{public}` policy fonksiyonu `anon`'dan alındığı için
    `anon`'un doğrudan storage sorgusu `42501` ile çöker. Bugün böyle bir sorgu yoktur
    (`getPublicUrl` istemci-tarafıdır); kabul kriteri **anon EXECUTE = 2** olarak KALDI,
    kalıcı kayıt bekçi 95'in 27 numaralı assert'i + §4.6 + spec §2.
  - `config.toml`'a `auto_expose_new_tables` YAZILMADI.
  - `set local role postgres` test kalıbı REDDEDİLDİ (yanlış-yeşil üretir).
  - `teknik-mimari.md:5618` (§20) ve `75_g27_medya_acl.sql` baş yorumu tarihsel kayıt olarak
    DEĞİŞTİRİLMEDİ; tarihçesi §4.6'da anlatıldı.

  ### (b) 🔒 Kullanıcı kalemleri — dev provası (§7) ön koşulları
  1. `anaokulu-dev` (ref `ypetyxojkqvswephlfil`) duraklatılmışsa panelden **Restore**.
  2. `SUPABASE_ACCESS_TOKEN` + `SUPABASE_DB_PASSWORD` **kullanıcının kabuğunda** tanımlı
     (ajan `.env`e/anahtarlara dokunmaz — CLAUDE.md).
  3. Dev'de bir test kullanıcısı + org (yoksa `authenticated` prob'u ATLANIR, gerekçesi §7'ye).
  4. Prova temizse: `dev`'e push → CI pgTAP yeşil → `dev→main` PR (kullanıcı onayı) →
     Actions deploy (düşük-trafik penceresi) → canlı duman listesi (§5) → canlı ACL sayımı:
     anon EXECUTE 74→2, anon INSERT 42→0, authenticated INSERT 56→9, x/t/m 59→0.
  5. Canlı deploy ÖNCESİ aynı **sahiplik prob'u** koşulur (`supabase_admin` sahipli nesne
     çıkarsa Katman A o nesneler için etkisizdir).

  ### (c) Devir
  - **YAML geçerliliği:** 3 workflow'un YAML'i yerelde çözümleyici olmadan kanıtlanamadı
    (PyYAML/js-yaml yok, yeni paket yasak); girinti-sütunu grep'i + görsel diff yapıldı,
    nihai kanıt ilk `dev` push'unda Actions'ın kendi parse'ıdır.
  - **Geri alma:** §3.4 rollback yorumu tek migration'la uygulanabilir — ama geri alma
    **eski maruziyete dönüştür**, bilinçli bir karardır.
  - …

  ## 7. Dev provası (hosted `anaokulu-dev`)

  <!-- Task 5 doldurur — 🔒 kullanıcı kapısı. -->

  ---

  ## Kapanış durumu

  **G40 kod tarafı KAPANDI** (Task 1-4 yerel commit; push YOK). Dev provası: … (Task 5).
  🔒 Kullanıcıda: §6(b) listesi (dev Restore · kabuk değişkenleri · test kullanıcısı ·
  push→PR→deploy zinciri · canlı deploy öncesi sahiplik prob'u).
  ````

- [ ] **Step 9b — Spec §2 `role_can` paragrafını C1 bulgusuna göre düzelt.**
  Dosya: `docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md` (blok METİNLE
  bulunur; §2 "**`role_can` neden istisna:**" paragrafının SON cümlesi). Spec de tek doğru
  kaynaktır — §4.6'ya yazılan düzeltmenin AYNISI buraya da girer.
  **ESKİ (birebir):**
  ```markdown
  `authenticated`'a bağlıdır; bugün uygulamada anon'un `storage.objects` sorgusu YOKTUR
  (`getPublicUrl` istemci-tarafıdır) — §4.4'e "anon `org-logos` public URL okuması" dumanı eklenir.
  ```
  **YENİ (birebir):**
  ```markdown
  `authenticated`'a bağlıdır. ⚠ **DÜZELTME (G40 inceleme A-C1, ölçüldü):** `role_can`
  istisnası `anon` için storage'ı KORUMAZ — `{public}` rollü storage policy'leri `role_can`
  dışında `"current_role"(uuid)`, `current_teacher_child_ids()`,
  `current_guardian_child_ids()` ve `current_org_ids()` de çağırır ve bunlar `anon`'dan
  alınır; bu yüzden `anon`'un DOĞRUDAN `storage.objects` sorgusu "0 satır" yerine
  `42501 permission denied for function current_teacher_child_ids` ile ÇÖKER (fonksiyonlar
  InitPlan olduğu için bucket süzgeci hatayı engellemez). Koruma `authenticated` için
  TAMDIR. Bugün uygulamada anon'un `storage.objects` sorgusu YOKTUR (`getPublicUrl`
  istemci-tarafıdır), bu yüzden bu **bilinçli kabul edilmiş bir kenar durumdur**; kalıcı
  kaydı bekçi 95'in 27 numaralı assert'i ("C1 KAYDI") ve `teknik-mimari.md` §4.6'dır.
  §4.4'e "anon `org-logos` public URL okuması" (P7) ve "anon `storage.objects` policy
  zinciri" (P8) dumanları eklenir.
  ```
  ⚠ Bu dosya da **CRLF**'tir → Write DEĞİL Edit; `old_string` dosyadan kopyalanır.

- [ ] **Step 10 — `docs/plans/40-grant-paritesi.md`: Global Constraints'te tek satırı güncelle.**
  ⚠ Plan dosyası yürütme öncesi commit'lidir (Fable); bu adım yalnız Global Constraints'teki
  `plan(N)`/sayı satırını günceller — dosya YARATILMAZ.
  Dosya: `docs/plans/40-grant-paritesi.md` (blok METİNLE bulunur — `**Bekçi 95:**` maddesi).
  **ESKİ (birebir — yalnız bu parça):**
  ```markdown
  - **Bekçi 95:** `supabase/tests/database/95_g40_grant_paritesi.sql`, `begin; … rollback;`, `plan(N)`;
  ```
  **YENİ (birebir — `N` yerine Task 1'in gerçek `plan()` sayısı yazılır):**
  ```markdown
  - **Bekçi 95:** `supabase/tests/database/95_g40_grant_paritesi.sql`, `begin; … rollback;`, `plan(<gerçek>)`;
  ```
  Başka hiçbir satır DEĞİŞMEZ (planın geri kalanı tarihsel kayıttır).

- [ ] **Step 11 — Doküman doğrulaması.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && git diff --stat && \
  sed -n '/^## Global Constraints/,/^---$/p' docs/plans/40-grant-paritesi.md | grep -c 'plan(N)'
  ```
  Expected: `git diff --stat` → `teknik-mimari.md`, `docs/plans/40-grant-paritesi.md` ve
  `docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md` değişmiş;
  `docs/audit/40-grant-paritesi.md` yeni (untracked, `git status`'ta görünür).
  Global Constraints bölümünde `plan(N)` **0 kez** geçer — rapor şablonlarındaki `plan(N)`
  atıfları KALIR (onlar doldurulacak yer tutuculardır), bu yüzden grep **yalnız** Global
  Constraints bölümüne sınırlanır.

- [ ] **Step 12 — "Yeşil-görev" kuralının bu görevdeki karşılığı.**
  Run: `cd "e:/Proje/Kayıt" && git status --short`
  Expected: yalnız 4 markdown dosyası (`M teknik-mimari.md`, `M docs/plans/40-grant-paritesi.md`,
  `M docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md`,
  `?? docs/audit/40-grant-paritesi.md`). `.sql`/`.ts`/`.tsx` DEĞİŞMEDİ → pgTAP/vitest/lint/build
  yeniden koşulmaz; Task 1'in yeşil koşusu geçerlidir (gerekçe commit gövdesinde).

- [ ] **Step 13 — Commit.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && git add teknik-mimari.md docs/audit/40-grant-paritesi.md docs/plans/40-grant-paritesi.md docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md && git commit -q -F - <<'EOF'
  docs(guvenlik): teknik-mimari grant modeli + G40 kapanis raporu (G40 Task 4)

  teknik-mimari.md: YENI §4.6 "Grant modeli — Data API ayricaliklari" (uc katman, anon
  istisnalari, authenticated izin listesi, 7 kolon-maskeli/kapali tablo, yeni nesne kurali
  — fonksiyon "kimse erisemez" DOGAMAZ, uclu revoke zorunlu, kapi bekci 95), function_privs_are
  yetersizligi + aclexplode/NULL-guvenli kalip, "revoke from public != revoke from anon" dersi,
  "policy'den cagrilan fonksiyon = cagiran rolun EXECUTE'u zorunlu (trigger'da degil)" dersi +
  11 kilitli fonksiyon, test-ici grant kalibi, G27'nin "yerel imajda yok" cumlesinin tarihcesi.
  Ayrica §4.4/§12.1/§12.2 CLI satirlari $SUPABASE_CLI pinine hizalandi, §11.2'ye grant kapisi
  isaretcisi, §19'a karar satiri eklendi. §20'deki tarihsel "npx supabase" cumlesi DEGISMEDI.

  docs/audit/40-grant-paritesi.md: §1-§6 (kok neden, canli olcum bulgusu, teslim, test
  sayilari, ACL onceki/sonraki + Katman A kaniti, dumanlar, kararlar/devir + 🔒 prova
  on kosullari); §7 "Dev provasi" Task 5 icin bos iskelet.

  docs/plans/40-grant-paritesi.md: Global Constraints'teki plan(N) gercek degere cevrildi.

  Spec §2 role_can paragrafi C1 bulgusuna gore duzeltildi: istisna anon icin storage'i
  KORUMAZ (dort {public} policy fonksiyonu anon'dan alindigi icin anon'un storage.objects
  sorgusu 42501 ile coker) — bilincli kenar durum, kalici kaydi bekci 95'in 27 numarali
  assert'i.

  Bu gorev .sql/.ts/.tsx dosyasina dokunmadigi icin pgTAP/vitest/lint/build yeniden
  kosulmadi; Task 1'in yesil kosusu gecerlidir.

  Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
  EOF
  ```
  Expected: **`4 files changed`** — `teknik-mimari.md` (M) + `docs/audit/40-grant-paritesi.md`
  (A) + `docs/plans/40-grant-paritesi.md` (M) + spec dosyası (M); `git status --short` BOŞ.
  ⚠ Heredoc satırlarındaki baştaki 2 boşluğu KOPYALAMAYIN.

---

### Task 5: Hosted `anaokulu-dev` provası (🔒 KULLANICI KAPISI)

**Files:** Modify `docs/audit/40-grant-paritesi.md` (**yalnız §7**). Başka hiçbir dosya.

**Interfaces**

- **Consumes:**
  - Task 4: `docs/audit/40-grant-paritesi.md` §7 boş iskeleti (`<!-- Task 5 doldurur … -->`)
    ve §4 tablosunun boş "Dev prova (§7)" sütunu.
  - Task 3 / bu planın **§S bloğu** — dev'de AYNI sorgular koşulur (yeniden yazılmaz).
  - Task 1: `supabase/migrations/20260828260000_g40_grant_paritesi.sql` dosya adı (iki aşamalı
    push bu dosyayı geçici olarak dizin dışına taşır).
  - Task 2: `npx -y supabase@2.116.0 …` pini.
- **Produces:** `docs/audit/40-grant-paritesi.md` §7 dolu + tek commit. Prova temizse
  kullanıcıya "push → PR → deploy" zinciri açılır (§6(b)4).
- **YAPMAZ:** prod'a (`anaokulu-prod`) hiçbir komut; `dev`'e/`main`'e git push; `.env`e yazma;
  dev'de veri silme/şema değiştirme (migration dışında).

---

#### Adımlar

- [ ] **Step 1 — 🔒 KAPI: kullanıcıdan "başla" onayı + ön koşul teyidi al. Yoksa DUR.**
  Kullanıcıya AYNEN sorulacaklar:
  1. "`anaokulu-dev` projesi (ref `ypetyxojkqvswephlfil`) **aktif mi**? Ücretsiz katmanda
     hareketsiz projeler duraklatılır — panelde `Restore` düğmesi görünüyorsa önce ona basın."
  2. "Bu kabukta `SUPABASE_ACCESS_TOKEN` ve `SUPABASE_DB_PASSWORD` **tanımlı mı**? (Ajan
     `.env` dosyalarına ve anahtarlara dokunmaz — CLAUDE.md.) Tanımlamak için:
     PowerShell'de `$env:SUPABASE_ACCESS_TOKEN = 'sbp_…'` ve
     `$env:SUPABASE_DB_PASSWORD = '…'`."
  3. "Dev veritabanında bir **test kullanıcısı + org** var mı? Yoksa `authenticated` prob'u
     atlanacak, gerekçesi rapora yazılacak."
  4. "Bu prova dev'e **16 + 1 migration** uygular ve Edge Function'ları dev'e deploy eder.
     **Başlayalım mı?**"
  Expected: dört maddeye de açık yanıt + net "başla". Herhangi biri belirsizse **DUR**,
  hiçbir komut koşma.

- [ ] **Step 2 — Kabuk değişkenlerini (değer görmeden) doğrula.**
  Run: `cd "e:/Proje/Kayıt" && echo "token_uzunluk=${#SUPABASE_ACCESS_TOKEN} sifre_uzunluk=${#SUPABASE_DB_PASSWORD}"`
  Expected: ikisi de **0'dan büyük**. 0 ise DUR ve Step 1(2)'ye dön (değerleri ASLA yazdırma).

- [ ] **Step 3 — Temiz ağaç.**
  Run: `cd "e:/Proje/Kayıt" && git status --short && git log --oneline -1`
  Expected: BOŞ; son commit `docs(guvenlik): … (G40 Task 4)`.

- [ ] **Step 4 — Projeye bağlan (`link`).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 link --project-ref ypetyxojkqvswephlfil`
  Expected: `Finished supabase link.` (parola `SUPABASE_DB_PASSWORD`'dan okunur; sorulursa
  `--password "$SUPABASE_DB_PASSWORD"` eklenir).
  Hata `project is paused` ise DUR → kullanıcıdan Restore iste.
  ⚠ `link` `supabase/.temp/` altına yerel durum yazar; bu dizin `.gitignore`'dadır.

  ⚠ **BAĞLANTI KİMLİK DOĞRULAMASI (ZORUNLU — prod koruması):**
  Run: `cd "e:/Proje/Kayıt" && cat supabase/.temp/linked-project.json`
  Expected: `{"ref":"ypetyxojkqvswephlfil","name":"anaokulu-dev", …}`.
  ⚠ `xynjhmbloskdjfkeefjc` / `anaokulu-prod` GÖRÜLÜRSE **DERHAL DUR** — sonraki hiçbir adım
  koşturulmaz. (Bu görev başlamadan önce repo PROD'a bağlıydı; `migration list --linked`
  çıktısı prod ile dev'de AYNIDIR ve yanlış bağlantıyı ayırt EDEMEZ.)
  Bu yüzden sonraki TÜM komutlarda `--linked` yerine **açık `--project-ref
  ypetyxojkqvswephlfil`** yazılır.

- [ ] **Step 5 — Uzak migration geçmişini oku (başlangıç ucu).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 migration list --project-ref ypetyxojkqvswephlfil`
  Expected: `Remote` sütununun son değeri **`20260827160000`** (G34) ve `Local` sütununda
  ondan sonra **17 dosya** bekliyor (16 × G35-G39 + 1 × G40).
  Uç farklıysa gerçek değeri not et ve rapora yaz — iki aşamalı push planı buna göre anlatılır.

- [ ] **Step 6 — Sahiplik prob'u (Katman A'nın TEK dayanağı) — deploy ÖNCESİ.**
  Yöntem: MCP `Supabase.execute_sql` (salt-okuma) ile, `project_id = ypetyxojkqvswephlfil`.
  **Fable koşar** (ajanın MCP erişimi yoksa aynı SQL psql ile de koşulabilir:
  `psql "postgresql://postgres:$SUPABASE_DB_PASSWORD@db.ypetyxojkqvswephlfil.supabase.co:5432/postgres" -c "…"`).
  SQL (§S bloğunun S10'u ile birebir aynı):
  ```sql
  select pg_get_userbyid(c.relowner) as sahip, count(*) as nesne
  from pg_class c where c.relnamespace = 'public'::regnamespace group by 1 order by 2 desc;
  select pg_get_userbyid(p.proowner) as sahip, count(*) as fonksiyon
  from pg_proc p where p.pronamespace = 'public'::regnamespace group by 1 order by 2 desc;
  ```
  Expected: **tek satır, `postgres`, %100** (yerelde 327 nesne + 182 fonksiyon, hepsi
  `postgres`).
  ⚠ `supabase_admin` sahipli satır çıkarsa: `alter default privileges for role postgres`
  o nesneler için ETKİSİZDİR (`postgres`, `supabase_admin`'in default ACL'ini değiştiremez —
  `permission denied to change default privileges`). Bu durumda **DUR**, sayıyı rapora yaz ve
  kararı spec §3.1'e geri götür (Katman A'nın kapsamı daralır; Katman B yine çalışır).

- [ ] **Step 7 — Aşama 1 hazırlığı: G40 migration'ını dizin DIŞINA al.**
  ⚠ `supabase db push` "belirli bir damgaya kadar" uygulama seçeneği SUNMAZ — `--help`
  çıktısındaki bayraklar yalnız `--include-all`, `--include-roles`, `--include-seed`,
  `--skip-vault`, `--dry-run`, `--db-url`, `--linked`, `--local`, `--project-ref`,
  `--password`'dur (2.116.0'da gerçek koşuyla doğrulandı). Bu yüzden izolasyonun **tek**
  gerçek yolu dosyayı geçici olarak taşımaktır.
  Run (`$G40P` §S başlığındaki tam yoldur; komut satırında AÇIKÇA yazılır —
  `G40P="C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p"`):
  ```bash
  G40P="C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p"
  cd "e:/Proje/Kayıt" && mkdir -p "$G40P/hold" && \
  mv supabase/migrations/20260828260000_g40_grant_paritesi.sql "$G40P/hold/" && \
  ls supabase/migrations/ | tail -3 && git status --short
  ```
  Expected: dizin ucu `20260828250000_g39_kullanim_tz.sql`; `git status` tek satır
  ` D supabase/migrations/20260828260000_g40_grant_paritesi.sql` (geçici; Step 12'de geri gelir).

- [ ] **Step 8 — Aşama 1 kuru koşu (`--dry-run`).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 db push --project-ref ypetyxojkqvswephlfil --dry-run`
  Expected: **16 migration** listelenir (`20260828100000` … `20260828250000`), G40 YOK.
  ⚠ Çıktı "migrations … skipped / out of order" derse komutu `--include-all` ile tekrar kur
  ve bunu rapora yaz; aksi halde `--include-all` KULLANILMAZ.

- [ ] **Step 9 — Aşama 1 push (G35-G39).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 db push --project-ref ypetyxojkqvswephlfil`
  Expected: 16 dosya `Applying migration …` ile hatasız uygulanır, `Finished supabase db push.`
  Hata gelirse DUR: hata metnini rapora AYNEN yaz, G40'a GEÇME (izolasyonun anlamı budur).

- [ ] **Step 10 — Sayım-1 (G40 ÖNCESİ dev tabanı).**
  Yöntem: MCP `Supabase.execute_sql`, §S bloğunun S1 / S2b / S3b / S5 / S6 / S7 / S8 / S9
  sorguları (aynı metin).
  Expected (dev, G40 ÖNCESİ — canlı ölçümle aynı mertebede olmalı):
  `anon_execute` ≈ 74-80 · `anon_insert` > 0 (≈ 42-44) · `auth_insert` ≈ 56-58 ·
  `auth_xtm` ≈ 59 · `public_execute` ≈ 22 · sequence satırı 12 · `pg_default_acl` sızıntısı
  r/f/S > 0 · S8 5/5 `t` · S9 11/11 `t`.
  Değerler §7 tablosunun "dev önce" sütununa yazılır. Sıfıra yakın çıkarsa DUR: dev'de daha
  önce elle bir revoke yapılmış olabilir; bu, karşılaştırmayı geçersiz kılar ve rapora yazılır.

- [ ] **Step 11 — G40 dosyasını geri koy.**
  Run:
  ```bash
  G40P="C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/5c1f568e-33fc-4b39-b8e7-0d8092bb7609/scratchpad/g40p"
  cd "e:/Proje/Kayıt" && mv "$G40P/hold/20260828260000_g40_grant_paritesi.sql" supabase/migrations/ && \
  git status --short && ls supabase/migrations/ | tail -2
  ```
  Expected: `git status` **BOŞ** (dosya birebir geri geldi); dizin ucu
  `20260828260000_g40_grant_paritesi.sql`.
  ⚠ `git status` boş değilse dosya bozulmuştur → `git checkout -- supabase/migrations/` ile
  geri al ve tekrar dene.

- [ ] **Step 12 — Aşama 2 kuru koşu.**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 db push --project-ref ypetyxojkqvswephlfil --dry-run`
  Expected: **yalnız 1 migration** — `20260828260000_g40_grant_paritesi.sql`.
  Birden fazla listeleniyorsa DUR (Aşama 1 eksik uygulanmıştır).

- [ ] **Step 13 — Aşama 2 push (G40).**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 db push --project-ref ypetyxojkqvswephlfil`
  Expected: `Applying migration 20260828260000_g40_grant_paritesi.sql...` → hatasız →
  `Finished supabase db push.`
  Süre beklentisi: saniyeler (GRANT/REVOKE ilişki kilidi almaz — spec §3.3).

- [ ] **Step 14 — Sayım-2 (G40 SONRASI dev).**
  Yöntem: Step 10'un birebir aynı sorguları.
  Expected (yerel "sonra" değerleriyle **BİREBİR** aynı olmalı):
  `anon_execute = 2` · `anon_select = 1` · `anon_insert = 0` · `auth_insert = 9` ·
  `auth_xtm = 0` · `public_execute = 0` · sequence satırı `0` ·
  `pg_default_acl` sızıntısı `r=0, f=0, S=0` · S8 **5/5 `f`** · S9 **11/11 `t`**.
  Ayrıca S1b listesi tam olarak `get_invitation_preview(text)` + `role_can(text,text)`;
  S2 tek satır `plans | SELECT`; S3 listesi 9 tablo; S4 6 satır.
  **Fark yalnız G40'a aittir** — iki aşamalı push'un amacı budur.

- [ ] **Step 15 — Sahiplik prob'unu TEKRARLA (migration sonrası).**
  Yöntem: Step 6'nın aynısı.
  Expected: yine `postgres` %100; nesne sayısı 16 migration nedeniyle Step 6'dakinden BÜYÜK
  olabilir (yeni tablolar) — sahip DEĞİŞMEMELİ.

- [ ] **Step 16 — Edge Function'ları dev'e deploy et.**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 functions deploy --project-ref ypetyxojkqvswephlfil`
  Expected: 21 fonksiyon `Deployed Function …`.
  ⚠ Deploy sonrası EF'ler `GEMINI_API_KEY`, `NETGSM_*`, `TURNSTILE_SECRET`, `SMS_MODE`,
  `PREREG_MODE`, `SENTRY_DSN`, `DEPLOY_SHA` bekler; **`health` bunların HİÇBİRİNE bağlı
  değildir** (yalnız `SUPABASE_URL`/`ANON_KEY`/`SERVICE_ROLE_KEY` + opsiyonel `DEPLOY_SHA`).
  Bu yüzden §7'de yalnız `health` dumanı koşulur; başka bir EF denenirse sır eksiğinden gelen
  kırmızı G40'a YAZILMAZ.

- [ ] **Step 17 — Dev anon anahtarını al.**
  Run: `cd "e:/Proje/Kayıt" && npx -y supabase@2.116.0 projects api-keys --project-ref ypetyxojkqvswephlfil -o json`
  Expected: `anon` / publishable anahtar tam metin (secret'lar `--reveal` olmadan maskelidir —
  bu adımda `--reveal` KULLANILMAZ). Anahtar kabuğa alınır:
  `DEVANON='<anon degeri>'`. Anahtar rapora YAZILMAZ (istemci anahtarı olsa da gereksizdir).

- [ ] **Step 18 — Dev prob P1 · `health` 200.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" "https://ypetyxojkqvswephlfil.supabase.co/functions/v1/health" -H "apikey: $DEVANON"
  ```
  Expected: **HTTP 200** + `{"ok":true,"sha":"…","ts":"…"}`.
  `ok:false` + 503 → dev'de `anon`'un `plans` SELECT'i kaybolmuş demektir → KIRMIZI.

- [ ] **Step 19 — Dev prob P2 · anon `plans` SELECT AÇIK.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/plans?select=code&limit=3" -H "apikey: $DEVANON"
  ```
  Expected: **200** + satırlar.

- [ ] **Step 20 — Dev prob P3 · anon `children` SELECT KAPALI.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/children?select=id&limit=1" -H "apikey: $DEVANON"
  ```
  Expected: **401** (kimliksiz) + gövdede `"code":"42501"` ve
  `permission denied for table children`. HTTP 200 `[]` gelirse G40 dev'de UYGULANMAMIŞTIR.

- [ ] **Step 21 — Dev prob P4 · anon `get_invitation_preview` AÇIK.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" -X POST "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/rpc/get_invitation_preview" \
    -H "apikey: $DEVANON" -H "Content-Type: application/json" -d '{"p_token":"yok-boyle-bir-token"}'
  ```
  Expected: **200** `[]`.

- [ ] **Step 22 — Dev prob P5 · anon `role_can` AÇIK.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" -X POST "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/rpc/role_can" \
    -H "apikey: $DEVANON" -H "Content-Type: application/json" -d '{"p_role":"owner","p_permission":"children.manage"}'
  ```
  Expected: **200** + `true`/`false`. (Parametre adları Task 3 Step 12'de doğrulanmıştır.)

- [ ] **Step 23 — Dev prob P6 · anon `current_org_ids` KAPALI.**
  Run:
  ```bash
  curl -s -w "\nHTTP %{http_code}\n" -X POST "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/rpc/current_org_ids" \
    -H "apikey: $DEVANON" -H "Content-Type: application/json" -d '{}'
  ```
  Expected: **404 `PGRST202`** ya da **401/403 `42501`**; 200 KABUL EDİLEMEZ. Gelen biçim
  rapora yazılır.

- [ ] **Step 24 — Dev prob P7 · `authenticated` yazma (KOŞULLU — Step 1(3)'e bağlı).**
  Ön koşul: dev'de test kullanıcısı + org VAR. Yoksa bu adım ATLANIR ve §7'ye
  *"authenticated prob'u atlandı — dev'de test kullanıcısı/org yok (🔒 ön koşul 3
  karşılanmadı); `anon` prob'ları ve ACL sayımları geçerlidir"* yazılır.
  Run (JWT al, sonra iki prob):
  ```bash
  DEVJWT=$(curl -s -X POST "https://ypetyxojkqvswephlfil.supabase.co/auth/v1/token?grant_type=password" \
    -H "apikey: $DEVANON" -H "Content-Type: application/json" \
    -d '{"email":"<dev test kullanicisi>","password":"<sifre>"}' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).access_token))")
  # (a) IZIN LISTESINDE OLAN tablo — okuma yolu acik olmali
  curl -s -o /dev/null -w "events SELECT: %{http_code}\n" "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/events?select=id&limit=1" \
    -H "apikey: $DEVANON" -H "Authorization: Bearer $DEVJWT"
  # (b) IZIN LISTESINDE OLMAYAN tablo — dogrudan INSERT reddedilmeli
  curl -s -w "\nchildren INSERT: HTTP %{http_code}\n" -X POST "https://ypetyxojkqvswephlfil.supabase.co/rest/v1/children" \
    -H "apikey: $DEVANON" -H "Authorization: Bearer $DEVJWT" -H "Content-Type: application/json" \
    -d '{"organization_id":"00000000-0000-0000-0000-000000000000","full_name":"G40 prob"}'
  ```
  Expected: (a) **200**; (b) **403** + `"code":"42501"` + `permission denied for table children`
  (RLS'e ULAŞMADAN, ACL katmanında reddedilir — G40'ın çekirdek iddiası).
  ⚠ (b) prob'u kasten geçersiz bir `organization_id` kullanır; ACL reddi bu yüzden RLS
  reddinden AYIRT EDİLEBİLİR (RLS reddi `42501` değil `new row violates row-level security
  policy` verir).

- [ ] **Step 25 — Dev ↔ yerel ACL karşılaştırma tablosunu oluştur.**
  Kaynaklar: bu planın §Ö tablosu (yerel önce) + Task 3 raporu §4 (yerel sonra) +
  Step 10 (dev önce) + Step 14 (dev sonra).
  **Kabul:** "yerel sonra" ile "dev sonra" sütunları **BİREBİR AYNI** olmalıdır. Sapma varsa
  her satırı ayrı ayrı rapora yaz ve nedenini araştır (en olası neden: dev'de eksik migration
  ya da `supabase_admin` sahipli nesne).

- [ ] **Step 26 — Raporun §7'sini yaz.**
  Dosya: `e:\Proje\Kayıt\docs\audit\40-grant-paritesi.md`
  **ESKİ (birebir):**
  ```markdown
  ## 7. Dev provası (hosted `anaokulu-dev`)

  <!-- Task 5 doldurur — 🔒 kullanıcı kapısı. -->
  ```
  **YENİ (birebir — `…` yerleri gerçek çıktıyla doldurulur):**
  ```markdown
  ## 7. Dev provası (hosted `anaokulu-dev`)

  **Tarih:** … · **Proje:** `anaokulu-dev` (ref `ypetyxojkqvswephlfil`) ·
  **CLI:** `supabase@2.116.0` (pinli) · **Kullanıcı onayı:** … (🔒 kapı, Step 1)

  ### 7.1 Ön koşullar

  | # | Ön koşul | Durum |
  |---|---|---|
  | 1 | Proje aktif (gerekirse panelden Restore) | … |
  | 2 | `SUPABASE_ACCESS_TOKEN` + `SUPABASE_DB_PASSWORD` kabukta (ajan `.env`e dokunmadı) | … |
  | 3 | Dev'de test kullanıcısı + org | … (yoksa §7.5 `authenticated` prob'u ATLANDI) |
  | 4 | `link` + `supabase/.temp/linked-project.json` = `ypetyxojkqvswephlfil` / `anaokulu-dev` (prod koruması) | … |
  | 5 | Başlangıç uzak migration ucu (`migration list --project-ref ypetyxojkqvswephlfil`) | `20260827160000` (G34) · bekleyen **17** |

  ### 7.2 Sahiplik prob'u (Katman A'nın tek dayanağı)

  | Ölçüm | Deploy ÖNCESİ | Migration SONRASI |
  |---|---|---|
  | `pg_class` sahipleri (`public`) | … | … |
  | `pg_proc` sahipleri (`public`) | … | … |
  | `supabase_admin` sahipli nesne | … | … |

  Beklenen ve gerçekleşen: **%100 `postgres`** → Katman A dev'de tam kapsamlı çalışır.

  ### 7.3 İki aşamalı push

  ⚠ **Yöntem notu:** `supabase db push` "belirli bir damgaya kadar uygula" seçeneği SUNMAZ
  (2.116.0 `--help`: `--include-all`, `--include-roles`, `--include-seed`, `--skip-vault`,
  `--dry-run`, `--db-url`, `--linked`, `--local`, `--project-ref`, `--password`). İzolasyon,
  G40 dosyasının `supabase/migrations/` dizininden geçici olarak çıkarılıp Aşama 1'den sonra
  geri konmasıyla sağlandı; dosya geri konduğunda `git status` boş doğrulandı (içerik birebir).

  | Aşama | Komut | Uygulanan | Sonuç |
  |---|---|---|---|
  | Kuru koşu 1 | `db push --project-ref … --dry-run` | 16 (G35-G39) | … |
  | Aşama 1 | `db push --project-ref …` | 16 | … |
  | Sayım-1 | MCP `execute_sql` (§S) | — | §7.4 "dev önce" |
  | Kuru koşu 2 | `db push --project-ref … --dry-run` | 1 (G40) | … |
  | Aşama 2 | `db push --project-ref …` | 1 | … |
  | Sayım-2 | MCP `execute_sql` (§S) | — | §7.4 "dev sonra" |

  ### 7.4 ACL karşılaştırması — yerel ↔ dev

  | § | Ölçüm | Yerel önce | Yerel sonra | Dev önce | Dev sonra | Eşleşme |
  |---|---|---|---|---|---|---|
  | S1 | `anon` etkin EXECUTE | 78 / 182 | … | … | … | … |
  | S2b | `anon` etkin SELECT | 45 / 72 | … | … | … | … |
  | S2b | `anon` etkin INSERT | 44 / 72 | … | … | … | … |
  | S3b | `authenticated` etkin INSERT | 58 / 72 | … | … | … | … |
  | S3b | `authenticated` TRIGGER∨REFERENCES∨MAINTAIN | 59 / 72 | … | … | … | … |
  | S4 | `authenticated` kolon UPDATE | 5 | … | … | … | … |
  | S5 | `PUBLIC` EXECUTE | 22 / 182 | … | … | … | … |
  | S6 | sequence anon/auth satırı | 12 | … | … | … | … |
  | S7 | `pg_default_acl` sızıntısı (r/f/S) | 16/2/6 | … | … | … | … |
  | S8 | 5 fonksiyonda `service_role` EXECUTE | 5/5 `t` | … | … | … | … |
  | S9 | 11 policy fonksiyonunda `authenticated` doğrudan EXECUTE | 11/11 `t` | … | … | … | … |

  **S1b (dev sonra) — `anon` EXECUTE'u kalan fonksiyonlar:** …
  **S3 (dev sonra) — `authenticated` yazma haklarının TAM listesi:** …

  ### 7.5 Edge Function + PostgREST prob'ları (dev)

  `npx -y supabase@2.116.0 functions deploy` → … fonksiyon. (Yalnız `health` dumanı koşuldu:
  diğer EF'ler dev'de tanımlı olmayan sırlara bağlıdır ve oradan gelen kırmızı G40'a ait
  değildir.)

  | # | Prob | Beklenen | Gerçekleşen |
  |---|---|---|---|
  | P1 | `GET /functions/v1/health` | 200 `{"ok":true,…}` | … |
  | P2 | anon `GET /rest/v1/plans` | 200 + satırlar | … |
  | P3 | anon `GET /rest/v1/children` | 401 + `42501 permission denied for table children` | … |
  | P4 | anon `POST /rpc/get_invitation_preview` | 200 `[]` | … |
  | P5 | anon `POST /rpc/role_can` | 200 `true`/`false` | … |
  | P6 | anon `POST /rpc/current_org_ids` | 404 `PGRST202` **ya da** 401/403 `42501` | … |
  | P7a | authenticated `GET /rest/v1/events` | 200 | … / ATLANDI |
  | P7b | authenticated `POST /rest/v1/children` | 403 + `42501` (RLS'e ULAŞMADAN) | … / ATLANDI |

  ### 7.6 Sonuç ve sonraki adım

  Prova **…** (temiz / sapmalı). Sapmalar: …

  🔒 **Kullanıcıda kalan zincir:** `dev`'e push → CI pgTAP yeşil → `dev→main` PR (kullanıcı
  onayı) → Actions deploy (düşük-trafik penceresi) → canlı duman listesi (§5) → **canlı
  deploy ÖNCESİ sahiplik prob'u** (§7.2 sorgusu) → canlı ACL sayımı: anon EXECUTE 74→2,
  anon INSERT 42→0, authenticated INSERT 56→9 tablo, x/t/m 59→0.
  ```

- [ ] **Step 27 — §4 tablosunun "Dev prova (§7)" sütununu doldur.**
  Dosya: `docs/audit/40-grant-paritesi.md` §4 tablosu (Task 4'te `…` bırakılmıştı).
  Her satırın son sütununa §7.4'teki "Dev sonra" değeri yazılır.
  Expected: §4 ve §7.4'teki dev değerleri BİREBİR aynı (kopya, yeniden ölçüm değil).

- [ ] **Step 28 — Bağlantıyı temizle ve ağacı doğrula.**
  Run: `cd "e:/Proje/Kayıt" && git status --short && ls supabase/migrations/ | tail -1`
  Expected: `git status` yalnız ` M docs/audit/40-grant-paritesi.md`; migration dizin ucu
  `20260828260000_g40_grant_paritesi.sql` (geçici taşıma geri alınmış).
  ⚠ `supabase/.temp/` ve `supabase/config.toml` DEĞİŞMEMİŞ olmalı (`link` yalnız `.temp`e
  yazar ve o dizin `.gitignore`dadır); `config.toml` değişmişse geri al.
  ⚠ Prova bittiğinde repo `anaokulu-dev`'e bağlı KALIR (`supabase/.temp/` git dışıdır ama bir
  sonraki oturumun `--linked` komutu için tuzaktır). Kullanıcıya "repo artık `anaokulu-dev`'e
  bağlı; prod'a dönmek gerekirse `npx -y supabase@2.116.0 link --project-ref xynjhmbloskdjfkeefjc`"
  bilgisi AÇIKÇA verilir.

- [ ] **Step 29 — Commit.**
  Run:
  ```bash
  cd "e:/Proje/Kayıt" && git add docs/audit/40-grant-paritesi.md && git commit -q -F - <<'EOF'
  docs(guvenlik): dev provasi sonuclari (G40 Task 5)

  Hosted anaokulu-dev (ref ypetyxojkqvswephlfil) provasi kullanici onayiyla kosuldu.
  Iki asamali push: once G35-G39 (16 migration) → ACL sayimi-1, sonra G40 → ACL sayimi-2;
  fark yalnız G40'a ait. `supabase db push` damga-sinirli uygulama SUNMADIGI icin izolasyon
  G40 dosyasinin gecici olarak dizin disina alinmasiyla saglandi (dosya birebir geri kondu).

  Sahiplik prob'u (Katman A'nin tek dayanagi) deploy oncesi ve migration sonrasi kosuldu.
  functions deploy + health 200; anon PostgREST prob'lari (plans acik, children kapali,
  get_invitation_preview + role_can acik, current_org_ids kapali); authenticated prob'u
  on kosula bagli olarak kosuldu/atlandi.

  Rapor §7 dolduruldu; §4 tablosunun "Dev prova" sutunu §7.4'ten kopyalandi.

  Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
  EOF
  ```
  Expected: `1 file changed`; `git status --short` BOŞ.
  ⚠ Heredoc satırlarındaki baştaki 2 boşluğu KOPYALAMAYIN.

- [ ] **Step 30 — Kullanıcıya rapor ver ve DUR.**
  Kullanıcıya iletilecekler: prova sonucu (temiz/sapmalı), §7.4 karşılaştırma tablosunun
  özeti (yerel ↔ dev eşleşti mi), 🔒 kalan zincir (push → PR → deploy → canlı sahiplik
  prob'u → canlı ACL sayımı).
  **Ajan `dev`'e push YAPMAZ, `main`'e PR AÇMAZ, prod'a hiçbir komut koşmaz** — bunlar
  kullanıcının açık talebine bağlıdır (CLAUDE.md "Süreç: push/deploy").
