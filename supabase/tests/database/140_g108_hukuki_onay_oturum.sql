-- G108 Koşu A — 140_g108_hukuki_onay_oturum.sql. Giriş sonrası hukuki onay kapısının sunucu tarafı:
-- user_legal_acceptances.kanal CHECK'inin 'oturum' ile genişlemesi, hukuki_onay_ver RPC'si ve
-- handle_new_user'ın profil adı yedeği (full_name yoksa name).
-- Kaynak: docs/superpowers/specs/2026-10-13-g108-google-ile-giris-design.md §6.2 (pgTAP);
-- docs/superpowers/plans/2026-10-14-g108-google-ile-giris.md §3, T3 (pgTAP 140 + 139).
-- Migration: 20261013100000_g108_hukuki_onay_oturum.sql.
--
-- Kalıp: 111_g61_hukuki_onay.sql (iskelet; meta veriyle açılan hesap fikstürü; kanal sayımı),
-- 139_g105_abonelik_suresi.sql (Y2-2'de silindi; doğrulanmış TOTP faktörü fikstürü; rol / kimlik kuralı),
-- 77_g27_search_path.sql (proconfig iddiası), 95_g40_grant_paritesi.sql (GRUP 4: PUBLIC EXECUTE'u
-- aclexplode ile ölçen iddia). ID öneki '140'.
-- auth.identities yazılmaz: handle_new_user ve RPC kimliğe bakmaz (111 emsali).
--
-- Gruplar: Y yapı (10) · D davranış (19) · H ad yedeği (3) → plan(32).
--
-- Fikstür kimlikleri (auth.users, postgres rolü — RLS bypass; handle_new_user her satır için
-- tetiklenir):
--   F1 (f1140140-…-000000000001) — faktörsüz; meta veri yalnız full_name (onay satırı YOK).
--   F2 (f2140140-…-000000000002) — doğrulanmış TOTP faktörlü: MFA kapısı sabit açık (Y3-4a, 2026-11-14) —
--     aal1'de de yazar, aal2'de aynı sürümle tekrar çağrı yeni satır eklemez.
--   F3 (f3140140-…-000000000003) — faktörsüz; meta veriyle açıldı: 'register' kanallı iki satır
--     (v0.3-2026-10). Kapı aynı sürümde çakışmaz, yeni sürümde ek satır (tarihçe) yazar.
--   F4 (f4140140-…-000000000004) — faktörsüz; tavan testi için 18 satır önceden (9 sürüm × 2 tür).
--   K  (cc140140-…-00000000000c) — yalnız CHECK iddiaları (F1–F4 sayımlarına karışmaz).
--   E1 / E2 / E3 (e1…, e2…, e3140140-…) — yalnız ad yedeği iddiaları (H grubu).
--
-- Rol / kimlik kuralı: okul kullanıcısı `set local role authenticated` + request.jwt.claims
-- (sub, role, aal). postgres'e dönüş HER ZAMAN `reset role` + claims'i boşaltma ikilisiyle:
-- auth.uid() postgres altında da claim'i okur; kimlik dolu kalırsa fikstür ve sayım ifadeleri de
-- o kullanıcının kimliğiyle koşar. Satır sayımları postgres olarak ve HER ZAMAN
-- `where user_id = '<fikstür>'` ile yapılır — tablo geneli sayım YOK (seed demo hesapları satır taşır).
--
-- ⚠ throws_ok(sql, errcode, description) 3-ARGÜMANLI YOKTUR (111 baş yorumundaki uyarı): ikinci
-- argüman 5 bayt uzunluğundaysa üçüncü argüman MESAJ (errmsg) sayılır, açıklama DEĞİL. Bu yüzden
-- DAİMA dört argüman: throws_ok(sql, 'P0001', '<ileti>', '<açıklama>'); iletisiz olanlar
-- throws_ok(sql, '23514', null, '<açıklama>').

begin;
create extension if not exists pgtap with schema extensions;
select plan(32); -- Y3-2a: 35→32 — platform yetkilisi (P) bölümü çıktı: D20, D21, D22 (#30–#32)

reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür (postgres; claims boş)
-- ════════════════════════════════════════════════════════════════════
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','f1140140-0000-0000-0000-000000000001','authenticated','authenticated','f1-140@test.local',
   '{"full_name":"F1 140"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','f2140140-0000-0000-0000-000000000002','authenticated','authenticated','f2-140@test.local',
   '{"full_name":"F2 140"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','f3140140-0000-0000-0000-000000000003','authenticated','authenticated','f3-140@test.local',
   '{"full_name":"F3 140","legal_kanal":"register","legal_aydinlatma_surum":"v0.3-2026-10","legal_kosullar_surum":"v0.3-2026-10"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','f4140140-0000-0000-0000-000000000004','authenticated','authenticated','f4-140@test.local',
   '{"full_name":"F4 140"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','cc140140-0000-0000-0000-00000000000c','authenticated','authenticated','k-140@test.local',
   '{"full_name":"K 140"}'::jsonb, now());

-- Doğrulanmış TOTP: F2 (aal1 / aal2 ayrımı).
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) values
  ('f2140140-1010-0000-0000-000000000002','f2140140-0000-0000-0000-000000000002','G108 fikstur','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-140-F2');

-- F4: tavan testi için 18 satır önceden (9 sürüm × 2 tür; hiçbiri v0.3-2026-10 ya da v0.4-2026-11
-- değil). Doğrudan INSERT postgres rolüyle (istemcinin yazma yolu yok).
insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
  select 'f4140140-0000-0000-0000-000000000004'::uuid, t.tur, 'v' || g || '.0-2025-01', 'register'::text
    from generate_series(1,9) g
   cross join (values ('platform_aydinlatma'),('kullanim_kosullari')) t(tur);

-- ════════════════════════════════════════════════════════════════════
-- Y — yapı (1-10): postgres rolü.
-- ════════════════════════════════════════════════════════════════════
select has_function('public', 'hukuki_onay_ver', array['text','text'],
  'Y1: hukuki_onay_ver(text, text) var'); -- 1
select is(
  (select p.prosecdef from pg_proc p where p.oid = 'public.hukuki_onay_ver(text,text)'::regprocedure),
  true, 'Y2: hukuki_onay_ver SECURITY DEFINER'); -- 2
select is(
  (select p.provolatile::text from pg_proc p where p.oid = 'public.hukuki_onay_ver(text,text)'::regprocedure),
  'v', 'Y3: hukuki_onay_ver VOLATILE (yazan islev)'); -- 3
select is(
  (select p.proconfig from pg_proc p where p.oid = 'public.hukuki_onay_ver(text,text)'::regprocedure),
  array['search_path=public']::text[], 'Y4: hukuki_onay_ver proconfig search_path=public'); -- 4
select is(
  has_function_privilege('anon', 'public.hukuki_onay_ver(text,text)', 'EXECUTE'),
  false, 'Y5: hukuki_onay_ver anon EXECUTE yok'); -- 5
select is(
  has_function_privilege('authenticated', 'public.hukuki_onay_ver(text,text)', 'EXECUTE'),
  true, 'Y6: hukuki_onay_ver authenticated EXECUTE var'); -- 6
select is(
  (select count(*)::int
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.oid = 'public.hukuki_onay_ver(text,text)'::regprocedure
      and a.grantee = 0
      and a.privilege_type = 'EXECUTE'),
  0, 'Y7: hukuki_onay_ver PUBLIC EXECUTE satiri yok (NULL proacl dahil)'); -- 7
select lives_ok(
  $q$insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
     values ('cc140140-0000-0000-0000-00000000000c', 'platform_aydinlatma', 'v0.3-2026-10', 'oturum')$q$,
  'Y8: kanal CHECK oturum degerini kabul eder'); -- 8
select throws_ok(
  $q$insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
     values ('cc140140-0000-0000-0000-00000000000c', 'platform_aydinlatma', 'v0.3-2026-10', 'x')$q$,
  '23514', null,
  'Y9: kanal CHECK x degerini reddeder (23514)'); -- 9
select ok(
  (select p.prosrc from pg_proc p where p.oid = 'public.handle_new_user()'::regprocedure) like '%->>''name''%',
  'Y10: handle_new_user govdesi name yedegini tasir (full_name eslesmez)'); -- 10

-- ════════════════════════════════════════════════════════════════════
-- D — davranış (11-29). Her çağrı authenticated + claims; sayımlar postgres olarak, user_id ile.
-- ════════════════════════════════════════════════════════════════════

-- F1: faktörsüz, aal1 (11-18).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f1140140-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'D1: F1 (faktorsuz, aal1) guncel surumleri onaylar'); -- 11
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select count(*)::int || ':' || coalesce(string_agg(distinct kanal, ','), '(bos)')
     from public.user_legal_acceptances where user_id = 'f1140140-0000-0000-0000-000000000001'),
  '2:oturum',
  'D2: F1 2 satir, ikisi de kanal=oturum'); -- 12
select is(
  (select bool_and(accepted_at = now())
     from public.user_legal_acceptances where user_id = 'f1140140-0000-0000-0000-000000000001'),
  true,
  'D3: F1 accepted_at sunucu zamani (now(), ayni islem)'); -- 13

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f1140140-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'D4: F1 ayni surumle ikinci cagri hatasiz (on conflict do nothing)'); -- 14
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select count(*)::int from public.user_legal_acceptances where user_id = 'f1140140-0000-0000-0000-000000000001'),
  2,
  'D5: F1 ikinci cagri satir eklemedi (hala 2)'); -- 15

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f1140140-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select throws_ok(
  $q$select public.hukuki_onay_ver('1.0','v0.3-2026-10')$q$,
  'P0001', 'gecersiz_surum',
  'D6: F1 bozuk surum (1.0) -> gecersiz_surum (check_violation cevirisi)'); -- 16
select throws_ok(
  $q$select public.hukuki_onay_ver(null,'v0.3-2026-10')$q$,
  'P0001', 'gecersiz_surum',
  'D7: F1 null surum -> gecersiz_surum'); -- 17
reset role;
select set_config('request.jwt.claims','',true);

-- Kimliksiz: postgres rolü, claims boş → auth.uid() null (18).
select throws_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'P0001', 'yetkisiz',
  'D8: kimliksiz (claims bos) -> yetkisiz'); -- 18

-- F2: doğrulanmış TOTP faktörlü (19-21).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f2140140-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'D9: F2 (dogrulanmis TOTP faktoru) aal1 -> MFA kapisindan gecer, onay yazilir'); -- 19
select set_config('request.jwt.claims','{"sub":"f2140140-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'D10: F2 aal2 -> ayni surumle yeniden cagri hata vermez (yeni satir yazmaz)'); -- 20
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select count(*)::int from public.user_legal_acceptances where user_id = 'f2140140-0000-0000-0000-000000000002'),
  2,
  'D11: F2 2 satir (aal1 cagrisi yazdi, aal2 tekrari satir eklemedi)'); -- 21

-- F3: meta veriyle açılmış, 'register' kanallı iki satır (22-26).
select is(
  (select count(*)::int || ':' || coalesce(string_agg(distinct kanal, ','), '(bos)')
     from public.user_legal_acceptances where user_id = 'f3140140-0000-0000-0000-000000000003'),
  '2:register',
  'D12: F3 baslangicta 2:register (F1 ve F2 cagrilari F3e yazmadi, uid oturumdan)'); -- 22

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f3140140-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'D13: F3 register kanalli satirlarla ayni surumler -> hatasiz'); -- 23
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select count(*)::int || ':' || coalesce(string_agg(distinct kanal, ','), '(bos)')
     from public.user_legal_acceptances where user_id = 'f3140140-0000-0000-0000-000000000003'),
  '2:register',
  'D14: F3 hala 2:register (cakisma yok, kanal degismedi)'); -- 24

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f3140140-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.4-2026-11','v0.4-2026-11')$q$,
  'D15: F3 yeni surum -> hatasiz'); -- 25
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select count(*)::int from public.user_legal_acceptances where user_id = 'f3140140-0000-0000-0000-000000000003'),
  4,
  'D16: F3 4 satir (eski 2 + yeni surum icin 2, tarihce korunur)'); -- 26

-- F4: 18 satır önceden; tavan 20 (27-29).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4140140-0000-0000-0000-000000000004","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $q$select public.hukuki_onay_ver('v0.3-2026-10','v0.3-2026-10')$q$,
  'D17: F4 18 satirda cagri gecer (tavan 20 asilmaz)'); -- 27
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select count(*)::int from public.user_legal_acceptances where user_id = 'f4140140-0000-0000-0000-000000000004'),
  20,
  'D18: F4 20 satir'); -- 28

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4140140-0000-0000-0000-000000000004","role":"authenticated","aal":"aal1"}', true);
select throws_ok(
  $q$select public.hukuki_onay_ver('v0.4-2026-11','v0.4-2026-11')$q$,
  'P0001', 'limit_asildi',
  'D19: F4 20 satirda farkli surumle cagri -> limit_asildi'); -- 29
reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- H — handle_new_user ad yedeği (33-35): postgres, claims boş.
-- ════════════════════════════════════════════════════════════════════
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','e1140140-0000-0000-0000-0000000000e1','authenticated','authenticated','e1-140@test.local',
   '{"name":"Yalniz Name"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','e2140140-0000-0000-0000-0000000000e2','authenticated','authenticated','e2-140@test.local',
   '{}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','e3140140-0000-0000-0000-0000000000e3','authenticated','authenticated','e3-140@test.local',
   '{"full_name":"Tam Ad","name":"Diger Ad"}'::jsonb, now());

select is(
  (select full_name from public.profiles where id = 'e1140140-0000-0000-0000-0000000000e1'),
  'Yalniz Name',
  'H1: yalniz name varsa profil adi name'); -- 33
select is(
  (select full_name from public.profiles where id = 'e2140140-0000-0000-0000-0000000000e2'),
  '',
  'H2: meta veri bos ise profil adi bos dize'); -- 34
select is(
  (select full_name from public.profiles where id = 'e3140140-0000-0000-0000-0000000000e3'),
  'Tam Ad',
  'H3: full_name ve name birlikte varsa full_name onceliklidir'); -- 35

select * from finish();
rollback;
