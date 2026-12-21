-- G57 Görev A2 + A4 (Sonnet-B) — SQL borcu pgTAP:
--   A2 (2.3) upsert_child_with_guardians UPDATE dalında class_id koruması.
--   A4 (2.5) NULL-org audit_log satırlarının imhası (purge_audit_log_null_org).
--
-- Fikstür kalıbı 103_g45_faz3.sql:30-80 (auth.users + organizations +
-- organization_members + `set local role authenticated` +
-- `set local request.jwt.claims`). UUID öneki '104b' bu dosyanın kendi
-- ayrık alanı — başka pgTAP dosyasının fikstürüne bağımlı DEĞİL.
-- `104_g57_sql_borc_a.sql` (Sonnet-A, Görev A1 + A3) AYRI bir begin/rollback
-- işlemidir, buradan tamamen izole.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür (B blok) — org 104b, owner (faktörsüz; bu fonksiyonlarda
-- zaten aal kapısı yok), 1 sınıf S1, 1 çocuk C2 (class_id=S1), 1 veli V
-- (C2'ye bağlı, is_primary + is_legal_representative — check_guardian_
-- invariants trigger'ının zorunlu kıldığı küme).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa10b-0000-0000-0000-000000000001','authenticated','authenticated','owner-104b@test.local', now());

insert into organizations (id, name, slug) values
  ('104b0010-0000-0000-0000-000000000001','Okul 104b','okul-104b-test');

insert into organization_members (organization_id, user_id, role) values
  ('104b0010-0000-0000-0000-000000000001','aaaaa10b-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('104b0020-0000-0000-0000-000000000001','104b0010-0000-0000-0000-000000000001','Sinif104b','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date,
                      enrollment_date, special_education) values
  ('104b0030-0000-0000-0000-000000000001','104b0010-0000-0000-0000-000000000001',
   '104b0020-0000-0000-0000-000000000001','Cocuk104b','Bir','2022-01-01', current_date, false);

insert into guardians (id, organization_id, full_name, phone) values
  ('104b0040-0000-0000-0000-000000000001','104b0010-0000-0000-0000-000000000001','Veli104b Bir','+905000001043');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary,
                             is_legal_representative) values
  ('104b0010-0000-0000-0000-000000000001','104b0030-0000-0000-0000-000000000001',
   '104b0040-0000-0000-0000-000000000001','anne', true, true);

-- ════════════════════════════════════════════════════════════════════
-- Görev A2 (2.3) — B1-B3: UPDATE dalı, aynı çocuk C2 üzerinde sıralı
-- geçişler. guardians dizisi MEVCUT bağı (V, is_primary+is_legal_
-- representative) HER ÇAĞRIDA aynen taşır — aksi hâlde RPC (:605 kaynak
-- satırı) bağı siler ve check_guardian_invariants 'gecersiz_durum' fırlatır.
-- full_name/phone guardian_id DOLU olsa da ZORUNLUDUR (gövdenin genel
-- doğrulama döngüsü guardian_id'den bağımsız çalışır).
-- ════════════════════════════════════════════════════════════════════

-- B1: child jsonb'de 'class_id' ANAHTARI YOK → mevcut class_id (S1) KORUNUR.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa10b-0000-0000-0000-000000000001","role":"authenticated"}';
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','104b0010-0000-0000-0000-000000000001',
  'child_id','104b0030-0000-0000-0000-000000000001',
  'child', jsonb_build_object(
    'first_name','Ali','last_name','Kaya','birth_date','2022-01-01',
    'status','active','photo_consent',false,'special_education',false),
  'guardians', jsonb_build_array(jsonb_build_object(
    'guardian_id','104b0040-0000-0000-0000-000000000001',
    'full_name','Veli104b Bir','phone','+905000001043','relation','anne',
    'is_primary',true,'is_legal_representative',true,'receives_notifications',true))));
reset role;
select is(
  (select class_id from children where id = '104b0030-0000-0000-0000-000000000001'),
  '104b0020-0000-0000-0000-000000000001'::uuid,
  'B1: class_id anahtari yok -> mevcut sinif (S1) KORUNUR'); -- 1

-- B2: child jsonb'de 'class_id': null AÇIKÇA gönderilir → sınıf null'lanır
-- (bilinçli geri alma yolu — anahtar-yokluğu muafiyetinden FARKLI dal).
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa10b-0000-0000-0000-000000000001","role":"authenticated"}';
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','104b0010-0000-0000-0000-000000000001',
  'child_id','104b0030-0000-0000-0000-000000000001',
  'child', jsonb_build_object(
    'first_name','Ali','last_name','Kaya','birth_date','2022-01-01',
    'status','active','photo_consent',false,'special_education',false,
    'class_id', null),
  'guardians', jsonb_build_array(jsonb_build_object(
    'guardian_id','104b0040-0000-0000-0000-000000000001',
    'full_name','Veli104b Bir','phone','+905000001043','relation','anne',
    'is_primary',true,'is_legal_representative',true,'receives_notifications',true))));
reset role;
select is(
  (select class_id from children where id = '104b0030-0000-0000-0000-000000000001'),
  null::uuid,
  'B2: class_id:null AÇIKÇA gönderilince sinif null lanir'); -- 2

-- B3: child jsonb'de 'class_id': S1 (yeniden) → sinif S1'e DÖNER (regresyon yok).
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa10b-0000-0000-0000-000000000001","role":"authenticated"}';
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','104b0010-0000-0000-0000-000000000001',
  'child_id','104b0030-0000-0000-0000-000000000001',
  'child', jsonb_build_object(
    'first_name','Ali','last_name','Kaya','birth_date','2022-01-01',
    'status','active','photo_consent',false,'special_education',false,
    'class_id', '104b0020-0000-0000-0000-000000000001'),
  'guardians', jsonb_build_array(jsonb_build_object(
    'guardian_id','104b0040-0000-0000-0000-000000000001',
    'full_name','Veli104b Bir','phone','+905000001043','relation','anne',
    'is_primary',true,'is_legal_representative',true,'receives_notifications',true))));
reset role;
select is(
  (select class_id from children where id = '104b0030-0000-0000-0000-000000000001'),
  '104b0020-0000-0000-0000-000000000001'::uuid,
  'B3: class_id:S1 yeniden gonderilince S1 e doner (regresyon yok)'); -- 3

-- B4: CREATE dalı — child_id YOK, child jsonb'de 'class_id' ANAHTARI YOK →
-- yeni çocuğun class_id NULL kalır (CREATE davranışı DEĞİŞMEDİ, v_class_id
-- yalnız anahtar varsa doluyor — kaynak :98/:337). RPC'nin dönüşü (yeni id)
-- aynı sorgunun içinde tekrar kullanılır — ayrı bir \gset adımına GEREK YOK.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa10b-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select class_id from children where id = (
    select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','104b0010-0000-0000-0000-000000000001',
      'child', jsonb_build_object(
        'first_name','CocukB4','last_name','Yeni','birth_date','2022-02-02',
        'status','active','photo_consent',false,'special_education',false),
      'guardians', jsonb_build_array(jsonb_build_object(
        'guardian_id','104b0040-0000-0000-0000-000000000001',
        'full_name','Veli104b Bir','phone','+905000001043','relation','anne',
        'is_primary',true,'is_legal_representative',true,'receives_notifications',true))))
  )),
  null::uuid,
  'B4: CREATE dali, class_id anahtari yok -> yeni cocugun class_id NULL (CREATE davranisi degismedi)'); -- 4
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Görev A4 (2.5) — NULL-org audit_log imhası (purge_audit_log_null_org).
-- Fikstür: 3 NULL-org satırı (organization_id null, actor_id null, action
-- 'member.2fa_recovery_used'; diff '{}'::jsonb — bu fikstürde gerçek target_
-- user_id şekli ÖNEMSİZ, yalnız imha mantığı ölçülüyor) + 1 org'lu ESKİ
-- satır (aynı 104b org'u, created_at 40 ay önce, diff'te ayırt edici
-- 'fixture' işaretiyle) — kapsam sızmadığını (yalnız NULL-org silinir)
-- kanıtlamak için. Not: bu aksiyonun üreticisi consume_mfa_recovery_code silindi (Y3-4a)
-- ve anahtar katalogdan çıktı (Y3-4a, 2026-11-14); audit_log'daki eski satırlar kalır ve imha
-- mantığı için hâlâ geçerli bir fikstür değeridir (audit_log.action'da DB kısıtı yoktur).
-- ════════════════════════════════════════════════════════════════════

insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, created_at) values
  (null, null, 'member.2fa_recovery_used', 'user', null, '{}'::jsonb, now() - interval '40 months'),
  (null, null, 'member.2fa_recovery_used', 'user', null, '{}'::jsonb, now() - interval '10 months'),
  (null, null, 'member.2fa_recovery_used', 'user', null, '{}'::jsonb, now());

insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, created_at) values
  ('104b0010-0000-0000-0000-000000000001','aaaaa10b-0000-0000-0000-000000000001','child.created','child',
   '104b0030-0000-0000-0000-000000000001', jsonb_build_object('fixture','104b-org-eski'), now() - interval '40 months');

-- A4 (1): p_months null -> 0 döner (varsayılan KAPALI), 3 NULL-org satır SİLİNMEDİ.
select ok(
  (public.purge_audit_log_null_org(null) = 0)
  and (select count(*)::int from audit_log where organization_id is null) = 3,
  'A4-1: p_months null -> 0 doner, NULL-org 3 satir SILINMEDI (varsayilan KAPALI)'); -- 5

-- A4 (2): 24 ay eşiği -> yalnız 40 aylık NULL-org satır silinir (1).
select is(public.purge_audit_log_null_org(24), 1,
  'A4-2: purge_audit_log_null_org(24) -> 1 (yalniz 40 aylik NULL-org satir)'); -- 6

-- A4 (3): kalan NULL-org satır (audit izi hariç, action <> 'data.deleted') = 2
-- (-10 aylık + şimdi).
select is(
  (select count(*)::int from audit_log
    where organization_id is null and action <> 'data.deleted'),
  2,
  'A4-3: kalan NULL-org satir (audit izi haric) = 2'); -- 7

-- A4 (4): org'lu eski satır DURUYOR — kapsam sızmadı (purge_audit_log_null_org
-- yalnız organization_id IS NULL satırlara dokunur).
select is(
  (select count(*)::int from audit_log
    where organization_id = '104b0010-0000-0000-0000-000000000001'
      and diff->>'fixture' = '104b-org-eski'),
  1,
  'A4-4: org lu eski satir DURUYOR (kapsam sizmadi)'); -- 8

-- A4 (5): NULL-org 'data.deleted'/'audit_log' audit izi 1 satır, diff->>'silinen'='1'.
select ok(
  (select count(*) from audit_log
    where organization_id is null and action = 'data.deleted' and entity_type = 'audit_log') = 1
  and (select diff->>'silinen' from audit_log
        where organization_id is null and action = 'data.deleted' and entity_type = 'audit_log'
        limit 1) = '1',
  'A4-5: NULL-org data.deleted/audit_log audit izi 1 satir, diff->>silinen=1'); -- 9

-- A4 (6): authenticated rolüyle çağrı ACL kapısında reddedilir (üçlü revoke).
set local role authenticated;
select throws_ok(
  $$select public.purge_audit_log_null_org(24)$$,
  '42501', null,
  'A4-6: authenticated purge_audit_log_null_org cagiramaz (ACL kapisi)'); -- 10
reset role;

select * from finish();
rollback;
