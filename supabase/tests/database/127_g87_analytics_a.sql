-- G87 Dalga A (Sonnet-A) — 127_g87_analytics_a.sql. Kaynak: docs/superpowers/
-- specs/2026-09-22-g87-analitik-raporlar-design.md §2.2; docs/superpowers/
-- plans/2026-09-22-g87-analitik-raporlar.md "Dalga A — Sonnet-A". Migration:
-- supabase/migrations/20260924110000_g87_analytics_a.sql (AYNI dalga, ayrı
-- dosya). Kalıp: 113_g66_sube_dagitimi.sql (fikstür + pg_temp JWT geçişi +
-- throws_ok 4-argümanlı); fikstür kuralı: superuser yazmalarından ÖNCE
-- `reset role;` + jwt claims temizliği (eski emsali 90_g38_destek_oturumu.sql silindi (Y3-2a)).
--
-- UUID öneki '1270' (kullanıcılar aaaa1270…/cccc1270…/dddd1270…; bbbb1270
-- teacher hesabı, üyeliği ve 20 / 34 numaralı iddiaları Y5-4b'de kalktı;
-- org A 12700000-…-000001, org B …-000002; kampüs Sube …-000102; sınıflar
-- …-000201/202; çocuklar …-000401..404).
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): announcement_reads ve
-- mark_announcements_read düştü → onları sınayan 13 iddia (1, 4–8, 11, 14–19)
-- ile yalnız onların fikstürü (veli üyeliği, veli kaydı ve bağı, beş duyuru)
-- kalktı: plan(42) → plan(29). parent-1270 hesabı mazeret satırlarının
-- requested_by'ı olduğu için durur; numaralar yeniden yazılmaz.
--
-- Fikstür tasarımı (attendance): org A'da TEK sınıf (Lale/000201) iki
-- kampüste iki çocuk taşır — C1 (Merkez) + C3 (Sube). Bu, `siniflar` bloğunun
-- "yalnız aralıkta kaydı olan sınıflar" kuralını 1 satırla test eder ve aynı
-- anda `p_location_id` süzgecinin C1/C3'ü ayırdığını (ikinci kampüs
-- filtresinde ilk kampüs çocuğu dışarıda) kanıtlar. C2 sınıfsızdır
-- (Papatya/000202 boş kalır — `yas_grubu` 'sinifsiz' testi). C4 deleted_at
-- doludur (her blokta hariç tutulmalı).
--
-- Tarih aralıkları: attendance/mazeret testleri [2026-05-04, 2026-05-05]
-- (2 hafta içi gün; önceki aralık [2026-05-02, 2026-05-03] — RPC'nin
-- `v_o_from := p_from - v_gun` formülüyle türer, elle YAZILMADI); children
-- testleri [2026-03-01, 2026-04-30] (ay kırılımı için 2 ay).
begin;
create extension if not exists pgtap with schema extensions;
select plan(27); -- Y5-4b: 29→27 — 20 ve 34 (teacher yetkisiz) iddiaları ile teacher üyeliği kalktı

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1270-0000-0000-0000-000000000001','authenticated','authenticated','owner-a-127@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccc1270-0000-0000-0000-000000000001','authenticated','authenticated','parent-a-127@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1270-0000-0000-0000-000000000001','authenticated','authenticated','owner-b-127@test.local', now());

insert into organizations (id, name, slug) values
  ('12700000-0000-0000-0000-000000000001','Okul 127A','okul-127a-test'),
  ('12700000-0000-0000-0000-000000000002','Okul 127B','okul-127b-test');

insert into organization_members (organization_id, user_id, role) values
  ('12700000-0000-0000-0000-000000000001','aaaa1270-0000-0000-0000-000000000001','owner'),
  ('12700000-0000-0000-0000-000000000002','dddd1270-0000-0000-0000-000000000001','owner');

-- İkinci kampüs (org A) — 'Merkez' otomatik trigger'dan gelir (org insert
-- anında). Sube ÜYELİK insert'lerinden SONRA eklenir (owner zaten current_
-- location_ids'te org'un TÜM lokasyonlarını görür — 20260811100000:165-180 —
-- bu sıra owner testlerini etkilemez).
insert into locations (id, organization_id, name) values
  ('12700000-0000-0000-0000-000000000102','12700000-0000-0000-0000-000000000001','Sube127');

insert into classes (id, organization_id, name, academic_year, capacity, age_group, location_id) values
  ('12700000-0000-0000-0000-000000000201','12700000-0000-0000-0000-000000000001','Lale127','2026-2027', 5, '3-4 yaş',
     (select id from locations where organization_id = '12700000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12700000-0000-0000-0000-000000000202','12700000-0000-0000-0000-000000000001','Papatya127','2026-2027', 3, '4-5 yaş',
     (select id from locations where organization_id = '12700000-0000-0000-0000-000000000001' and name = 'Merkez'));

-- Çocuklar: C1 (Lale/Merkez, aktif) · C2 (sınıfsız/Merkez,
-- aktif) · C3 (Lale/Sube127, aktif) · C4 (Lale/Merkez, SİLİNMİŞ).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, enrollment_date, location_id) values
  ('12700000-0000-0000-0000-000000000401','12700000-0000-0000-0000-000000000001',
     '12700000-0000-0000-0000-000000000201','Ada','Uc1270','2022-01-01','active','2026-03-15',
     (select id from locations where organization_id = '12700000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12700000-0000-0000-0000-000000000402','12700000-0000-0000-0000-000000000001',
     null,'Bora','Uc1270','2022-02-01','active','2026-04-10',
     (select id from locations where organization_id = '12700000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12700000-0000-0000-0000-000000000403','12700000-0000-0000-0000-000000000001',
     '12700000-0000-0000-0000-000000000201','Cem','Uc1270','2022-03-01','active','2026-01-05',
     '12700000-0000-0000-0000-000000000102'),
  ('12700000-0000-0000-0000-000000000404','12700000-0000-0000-0000-000000000001',
     '12700000-0000-0000-0000-000000000201','Deniz','Uc1270','2022-04-01','active','2026-02-01',
     (select id from locations where organization_id = '12700000-0000-0000-0000-000000000001' and name = 'Merkez'));
update children set deleted_at = now() where id = '12700000-0000-0000-0000-000000000404';

-- Devamsızlık — mevcut aralık [05-04,05-05]: C1 present/late, C3 absent/absent.
-- Önceki aralık [05-02,05-03] FARKLI dağılım: ikisi de present/present
-- (oncekiOran <> oran testi). location_id KOLONU VERİLMEZ — trigger çocuğun
-- location_id'sinden türetir (set_location_id_default).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000401','12700000-0000-0000-0000-000000000201','2026-05-04','present','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000401','12700000-0000-0000-0000-000000000201','2026-05-05','late','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000403','12700000-0000-0000-0000-000000000201','2026-05-04','absent','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000403','12700000-0000-0000-0000-000000000201','2026-05-05','absent','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000401','12700000-0000-0000-0000-000000000201','2026-05-02','present','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000401','12700000-0000-0000-0000-000000000201','2026-05-03','present','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000403','12700000-0000-0000-0000-000000000201','2026-05-02','present','aaaa1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000403','12700000-0000-0000-0000-000000000201','2026-05-03','present','aaaa1270-0000-0000-0000-000000000001');

-- Mazeret: C1 pending (05-04), C3 approved (05-05). location_id trigger'dan.
insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, status, requested_by) values
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000401','2026-05-04','2026-05-04','hastalik','pending','cccc1270-0000-0000-0000-000000000001'),
  ('12700000-0000-0000-0000-000000000001','12700000-0000-0000-0000-000000000403','2026-05-05','2026-05-05','aile','approved','cccc1270-0000-0000-0000-000000000001');

-- Geçici JWT yardımcısı — kalıp: 113_g66_sube_dagitimi.sql:171-172.
create function pg_temp.g127_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- YAPI + ACL
-- ════════════════════════════════════════════════════════════════════

select has_function('public','analytics_attendance', array['uuid','date','date','uuid'],
  'analytics_attendance(uuid,date,date,uuid) var'); -- 2
select has_function('public','analytics_children', array['uuid','date','date','uuid'],
  'analytics_children(uuid,date,date,uuid) var'); -- 3

select is(has_function_privilege('anon', 'public.analytics_attendance(uuid,date,date,uuid)', 'EXECUTE'), false,
  'anon analytics_attendance EXECUTE edemez'); -- 9
select is(has_function_privilege('anon', 'public.analytics_children(uuid,date,date,uuid)', 'EXECUTE'), false,
  'anon analytics_children EXECUTE edemez'); -- 10
select is(has_function_privilege('authenticated', 'public.analytics_attendance(uuid,date,date,uuid)', 'EXECUTE'), true,
  'authenticated analytics_attendance EXECUTE edebilir'); -- 12
select is(has_function_privilege('authenticated', 'public.analytics_children(uuid,date,date,uuid)', 'EXECUTE'), true,
  'authenticated analytics_children EXECUTE edebilir'); -- 13

-- ════════════════════════════════════════════════════════════════════
-- analytics_attendance — [2026-05-04, 2026-05-05]
-- ════════════════════════════════════════════════════════════════════

-- 20) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated; select pg_temp.g127_jwt('dddd1270-0000-0000-0000-000000000001');
select is(
  (select public.analytics_attendance('12700000-0000-0000-0000-000000000002','2026-05-04','2026-05-05', null) -> 'seri'),
  '[]'::jsonb, '21: org izolasyonu — org B kurucusu kendi org u için seri boş (org A verisi hiç görülmez)'); -- 21
reset role;

set local role authenticated; select pg_temp.g127_jwt('aaaa1270-0000-0000-0000-000000000001');
select is(
  (select (public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'ozet' ->> 'oran')::numeric),
  50.00, '22: ozet.oran = (present+late)/(present+late+excused+absent)*100 = 2/4*100 = 50.00'); -- 22
select is(
  (select jsonb_array_length(public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'seri')),
  2, '23: seri uzunluğu = 2 (iki işaretli gün)'); -- 23
select is(
  (select jsonb_array_length(public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'siniflar')),
  1, '24: siniflar 1 satır (yalnız Lale127 in aralıkta kaydı var)'); -- 24
select is(
  (select public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'devamsizlar' -> 0 ->> 'child_id'),
  '12700000-0000-0000-0000-000000000403', '25: devamsizlar[0] en çok absent li çocuk (C3, absent=2)'); -- 25
select is(
  (select (public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'devamsizlar' -> 0 ->> 'absent')::int),
  2, '26: devamsizlar[0].absent = 2'); -- 26
select is(
  (select public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'devamsizlar' -> 0 ->> 'ad'),
  'Cem Uc1270', '27: devamsizlar[0].ad = first_name || '' '' || last_name'); -- 27
select is(
  (select (public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'mazeret' ->> 'pending')::int),
  1, '28: mazeret.pending = 1'); -- 28
select is(
  (select (public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05', null) -> 'ozet' ->> 'onceki_oran')::numeric),
  100.00, '29: onceki_oran = 100.00 (önceki aralıkta farklı dağılım — tamamı present)'); -- 29

-- 30-31) p_location_id = Sube127: ilk kampüs çocuğu (C1) dışarıda, yalnız
--        ikinci kampüs çocuğu (C3) kalır.
select is(
  (select jsonb_array_length(public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05',
     '12700000-0000-0000-0000-000000000102') -> 'devamsizlar')),
  1, '30: p_location_id=Sube127 -> devamsizlar 1 satır (yalnız C3)'); -- 30
select is(
  (select public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-04','2026-05-05',
     '12700000-0000-0000-0000-000000000102') -> 'devamsizlar' -> 0 ->> 'child_id'),
  '12700000-0000-0000-0000-000000000403', '31: p_location_id=Sube127 -> kalan çocuk C3 (C1 dışarıda)'); -- 31
reset role;

set local role authenticated; select pg_temp.g127_jwt('aaaa1270-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-05-05','2026-05-04', null)$$,
  'P0001', 'gecersiz_girdi', '32: p_to < p_from -> gecersiz_girdi'); -- 32
select throws_ok(
  $$select public.analytics_attendance('12700000-0000-0000-0000-000000000001','2026-01-01', '2026-01-01'::date + 401, null)$$,
  'P0001', 'gecersiz_girdi', '33: aralık 401 gün -> gecersiz_girdi'); -- 33
reset role;

-- ════════════════════════════════════════════════════════════════════
-- analytics_children — [2026-03-01, 2026-04-30]
-- ════════════════════════════════════════════════════════════════════

-- 34) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated; select pg_temp.g127_jwt('aaaa1270-0000-0000-0000-000000000001');
select is(
  (select jsonb_array_length(public.analytics_children('12700000-0000-0000-0000-000000000001','2026-03-01','2026-04-30', null) -> 'yeni_kayit_seri')),
  2, '35: yeni_kayit_seri ay kırılımı -> 2 ay (2026-03: C1, 2026-04: C2)'); -- 35
select is(
  (select (public.analytics_children('12700000-0000-0000-0000-000000000001','2026-03-01','2026-04-30', null) -> 'ozet' ->> 'yeni_kayit')::int),
  2, '36: ozet.yeni_kayit = 2 (C1+C2 aralıkta kayıtlı, C3 dışarıda, C4 silinmiş)'); -- 36
select is(
  (select (public.analytics_children('12700000-0000-0000-0000-000000000001','2026-03-01','2026-04-30', null) -> 'durum' ->> 'active')::int),
  3, '37: durum.active = 3 (C1+C2+C3, C4 silinmiş hariç, ANLIK — aralıktan bağımsız)'); -- 37
select is(
  (select (elem ->> 'mevcut')::int
     from jsonb_array_elements(public.analytics_children('12700000-0000-0000-0000-000000000001','2026-03-01','2026-04-30', null) -> 'doluluk') elem
    where elem ->> 'class_id' = '12700000-0000-0000-0000-000000000201'),
  2, '38: doluluk Lale127.mevcut = 2 (C1+C3 aktif)'); -- 38
select is(
  (select (elem ->> 'capacity')::int
     from jsonb_array_elements(public.analytics_children('12700000-0000-0000-0000-000000000001','2026-03-01','2026-04-30', null) -> 'doluluk') elem
    where elem ->> 'class_id' = '12700000-0000-0000-0000-000000000201'),
  5, '39: doluluk Lale127.capacity = 5'); -- 39
select is(
  (select (elem ->> 'sayi')::int
     from jsonb_array_elements(public.analytics_children('12700000-0000-0000-0000-000000000001','2026-03-01','2026-04-30', null) -> 'yas_grubu') elem
    where elem ->> 'age_group' = 'sinifsiz'),
  1, '40: yas_grubu ''sinifsiz'' satırı sayi=1 (yalnız C2, sınıfsız)'); -- 40
select throws_ok(
  $$select public.analytics_children('12700000-0000-0000-0000-000000000001','2026-04-30','2026-03-01', null)$$,
  'P0001', 'gecersiz_girdi', '41: p_to < p_from -> gecersiz_girdi (children — aynı ortak kapı)'); -- 41
select throws_ok(
  $$select public.analytics_children('12700000-0000-0000-0000-000000000001','2026-01-01','2026-01-01'::date + 401, null)$$,
  'P0001', 'gecersiz_girdi', '42: aralık 401 gün -> gecersiz_girdi (children — aynı ortak kapı)'); -- 42
reset role;

select * from finish();
rollback;
