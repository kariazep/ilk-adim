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
-- aclexplode + NULL-güvenli küme-eşitliği;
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
--   grant  update on table public.profiles to authenticated;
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
