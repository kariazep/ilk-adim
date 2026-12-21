-- Sahne Modu'nun iki okuma işlevi (Y7-4 kartı P1, A1): `lottery_sahne_durum`, `lottery_sahne_yuk`
-- (20261213100000_y7_sahne_islevleri.sql). G41 Görev 12'nin kodla çağrılan iki halka açık işlevinin
-- (`lottery_public_status`, `lottery_public_payload`) yerini alırlar: kura kimliğiyle bulunur, `lottery.manage`
-- yetkisi sorulur, süre kapısı yoktur. Kişisel veri disiplini aynen sürer. Dosya adı bilinçli korunur (G15).
--
-- UUID öneki (dosya no 99): org 99101010-…-101011; kullanıcı 99000000-…-01 (sahip), …-02 (üyeliksiz);
-- sınıf 99601000-…; başvuru 99401000-…; kura 99501000-….
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in aynı dosyada
-- POZİTİF ikizi var.
--
-- Fikstür haritası (altı kura, tek org, ayrı dönemler):
--   LD  (dönem 2094-2095): draft, HİÇ kilitlenmedi → kura_bulunamadi.
--   LF0 (dönem 2095-2096): kilitlendi → kilidi açıldı (Faz 0; `events`
--     döner, aday listesi/taahhüt gizli).
--   LA  (dönem 2096-2097): yalnız kilitli, show_initials=false (Faz A).
--   LB  (dönem 2097-2098): yalnız kilitli, show_initials=true (Faz A).
--   LV2 (dönem 2098-2099): kilit→çekim→onay (Faz B/C) — D1 dogrudan
--     (özel nitelikli veri `ozel_egitim`) + P1+P2 sibling — ÜÇÜ DE HER
--     ZAMAN placed (quota=3 tam eşleşir) + R1 rest (HER ZAMAN reserve) —
--     desen 98_g41_akis_d.sql'deki "her zaman" garantisiyle AYNI (şans/sıraya
--     bağımlı DEĞİL). P1 kilit-sonrası vazgeçme bayrağı taşır → draw SONUNDA
--     otomatik `vacated` placement_events (Y2). Yük iki kez alınır: çekilmiş ve onaylı.
--   LV1 (dönem 2000-2001): DOĞRUDAN INSERT (v1 geçmiş veri simülasyonu
--     — `lottery_lock_draw` G41 Görev 9'da SÖKÜLDÜ, artık hiçbir RPC v1 satırı
--     ÜRETEMEZ; yalnız `criteria.version≠2` bir satırı simüle eder).

begin;
create extension if not exists pgtap with schema extensions;
select plan(126);

-- ════════════════════════════════════════════════════════════════════
-- YAPI — iki yeni işlev var, eski ikisi yok, eski adları anan gövde kalmadı.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','lottery_sahne_durum', array['uuid'], 'lottery_sahne_durum(uuid) var');
select has_function('public','lottery_sahne_yuk', array['uuid'], 'lottery_sahne_yuk(uuid) var');
select hasnt_function('public','lottery_public_status', 'lottery_public_status katalogda YOK');
select hasnt_function('public','lottery_public_payload', 'lottery_public_payload katalogda YOK');
select is(
  (select count(*)::int from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and p.proname || ' ' || p.prosrc ~ 'lottery_public_(status|payload)'),
  0, 'son-govde taramasi: eski iki adi tasiyan ya da govdesinde anan islev YOK');
select is(
  (select count(*)::int from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and p.proname || ' ' || p.prosrc ~ 'lottery_sahne_(durum|yuk)'),
  2, 'kor-tarama sigortasi: ayni tarama yeni iki islevi goruyor');
select is(
  (select count(*)::int from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in ('lottery_sahne_durum','lottery_sahne_yuk')
      and p.prosecdef and p.provolatile = 's' and p.proconfig = array['search_path=public']),
  2, 'iki islev de security definer, stable ve sabit search_path');

-- ════════════════════════════════════════════════════════════════════
-- ACL — authenticated POZİTİF; anon/public/service_role NEGATİF (K4 çifti).
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('authenticated','public.lottery_sahne_durum(uuid)','execute'), true,
  'K4: authenticated lottery_sahne_durum i cagirabilir');
select is(has_function_privilege('authenticated','public.lottery_sahne_yuk(uuid)','execute'), true,
  'K4: authenticated lottery_sahne_yuk i cagirabilir');
select is(has_function_privilege('anon','public.lottery_sahne_durum(uuid)','execute'), false,
  'anon lottery_sahne_durum i cagiramaz');
select is(has_function_privilege('public','public.lottery_sahne_durum(uuid)','execute'), false,
  'public lottery_sahne_durum i cagiramaz');
select is(has_function_privilege('service_role','public.lottery_sahne_durum(uuid)','execute'), false,
  'service_role lottery_sahne_durum i cagiramaz');
select is(has_function_privilege('anon','public.lottery_sahne_yuk(uuid)','execute'), false,
  'anon lottery_sahne_yuk i cagiramaz');
select is(has_function_privilege('public','public.lottery_sahne_yuk(uuid)','execute'), false,
  'public lottery_sahne_yuk i cagiramaz');
select is(has_function_privilege('service_role','public.lottery_sahne_yuk(uuid)','execute'), false,
  'service_role lottery_sahne_yuk i cagiramaz');

-- K4 negatif GERÇEK-DENEME (yalnız katalog metadata değil).
set local role anon;
select throws_ok(
  $$select public.lottery_sahne_durum('99501000-0000-0000-0000-0000000000ff')$$,
  '42501', null, 'anon lottery_sahne_durum i CAGIRAMAZ (gercek deneme)');
select throws_ok(
  $$select public.lottery_sahne_yuk('99501000-0000-0000-0000-0000000000ff')$$,
  '42501', null, 'anon lottery_sahne_yuk i CAGIRAMAZ (gercek deneme)');
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — Org 99 (active): sahip O; ayrıca üyeliği olmayan ikinci kullanıcı.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','99000000-0000-0000-0000-000000000001','authenticated','authenticated','owner-99@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','99000000-0000-0000-0000-000000000002','authenticated','authenticated','uyeliksiz-99@test.local', now());

insert into organizations (id, name, slug) values
  ('99101010-1010-1010-1010-101010101011','Okul 99','okul-99-test');

create temporary table t99_loc (name text primary key, id uuid);
insert into t99_loc values ('merkez', (select id from locations where organization_id = '99101010-1010-1010-1010-101010101011' limit 1));
grant select on t99_loc to authenticated;

insert into organization_members (organization_id, user_id, role, status) values
  ('99101010-1010-1010-1010-101010101011','99000000-0000-0000-0000-000000000001','owner','active');

-- Her kura KENDİ dönemiyle (`academic_year`) EŞLEŞEN bir sınıf ister
-- (g41_kilit_dogrula: `sinif_donem_uyumsuz` — AYNI sınıf birden çok
-- döneme AYNI ANDA uyamaz) — LD/LF0/LA/LB/LV2 için AYRI beş sınıf. cA
-- kapasitesi 3 (D1 dogrudan + P1+P2 sibling — üçü de HER ZAMAN placed).
insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('99601000-0000-0000-0000-000000000001','99101010-1010-1010-1010-101010101011','99 cA','2098-2099',3,(select id from t99_loc where name='merkez')),
  ('99601000-0000-0000-0000-000000000002','99101010-1010-1010-1010-101010101011','99 cLD','2094-2095',1,(select id from t99_loc where name='merkez')),
  ('99601000-0000-0000-0000-000000000003','99101010-1010-1010-1010-101010101011','99 cLF0','2095-2096',1,(select id from t99_loc where name='merkez')),
  ('99601000-0000-0000-0000-000000000004','99101010-1010-1010-1010-101010101011','99 cLA','2096-2097',1,(select id from t99_loc where name='merkez')),
  ('99601000-0000-0000-0000-000000000005','99101010-1010-1010-1010-101010101011','99 cLB','2097-2098',1,(select id from t99_loc where name='merkez'));

-- ── Başvurular ───────────────────────────────────────────────────────
-- LA/LB/LF0 için birer tekil başvuru; LV2 için P1+P2 (sibling)+R1 (rest);
-- ayrıca bağımsız bir `havuz_disi` başvuru (H1, yas_disi gerekçeli).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, priority_flags
) values
  ('99401000-0000-0000-0000-000000000012','99101010-1010-1010-1010-101010101011','2095-2096','Aday','LF0','2093-01-01','VeliLF0','05559990012',(select id from t99_loc where name='merkez'),'{}'),
  ('99401000-0000-0000-0000-000000000010','99101010-1010-1010-1010-101010101011','2096-2097','Aday','LA','2093-01-01','VeliLA','05559990010',(select id from t99_loc where name='merkez'),'{}'),
  ('99401000-0000-0000-0000-000000000011','99101010-1010-1010-1010-101010101011','2097-2098','Aday','LB','2093-01-01','VeliLB','05559990011',(select id from t99_loc where name='merkez'),'{}'),
  ('99401000-0000-0000-0000-000000000001','99101010-1010-1010-1010-101010101011','2098-2099','GizliAdSoyad','KamuyaSizmaz1','2093-01-01','VeliP1Gizli','05559990001',(select id from t99_loc where name='merkez'),'{"sibling":true}'),
  ('99401000-0000-0000-0000-000000000002','99101010-1010-1010-1010-101010101011','2098-2099','GizliAdSoyad','KamuyaSizmaz2','2093-01-02','VeliP2Gizli','05559990002',(select id from t99_loc where name='merkez'),'{"sibling":true}'),
  ('99401000-0000-0000-0000-000000000003','99101010-1010-1010-1010-101010101011','2098-2099','GizliAdSoyad','KamuyaSizmaz3','2093-01-03','VeliR1Gizli','05559990003',(select id from t99_loc where name='merkez'),'{}');

-- Havuz-dışı (H1) — `yas_disi` gerekçeli, LV2'nin dönemiyle AYNI ama
-- lottery_position='havuz_disi' olduğundan g41_kilit_havuz'a HİÇ girmez.
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, lottery_position, position_reason_code
) values (
  '99401000-0000-0000-0000-000000000004','99101010-1010-1010-1010-101010101011','2098-2099','GizliAdSoyad','KamuyaSizmazH1','2093-01-04','VeliH1Gizli','05559990004',
  (select id from t99_loc where name='merkez'),'havuz_disi','yas_disi'
);

-- D1 — `dogrudan` + ÖZEL NİTELİKLİ VERİ (`ozel_egitim`):
-- special_education=true + consent_health_data=true
-- ZORUNLU (applications_special_education_reason_check). LV2'nin havuzuna
-- girer (g41_kilit_havuz `dogrudan`ı da kapsar) — quota=3'e karşı D1
-- (dogrudan, kontenjandan düşer) + P1+P2 (sibling tier) = TAM 3, HER ZAMAN
-- ÜÇÜ DE placed (akis_d "HER ZAMAN" ilkesi AYNEN).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, lottery_position, position_reason_code, special_education, consent_health_data
) values (
  '99401000-0000-0000-0000-000000000005','99101010-1010-1010-1010-101010101011','2098-2099','GizliAdSoyad','KamuyaSizmazD1','2093-01-05','VeliD1Gizli','05559990005',
  (select id from t99_loc where name='merkez'),'dogrudan','ozel_egitim', true, true
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table t99_lot (name text primary key, id uuid);

-- ════════════════════════════════════════════════════════════════════
-- LD — draft, HİÇ kilitlenmedi.
-- ════════════════════════════════════════════════════════════════════
insert into t99_lot values ('ld', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','LD Hic Kilitlenmedi','period','2094-2095','location_id',(select id from t99_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2094-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','g1','label','Grup1','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('99601000-0000-0000-0000-000000000002'))),
      'priority_tiers', jsonb_build_array(), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

-- ════════════════════════════════════════════════════════════════════
-- LF0 — kilitlenip AÇILACAK (Faz 0).
-- ════════════════════════════════════════════════════════════════════
insert into t99_lot values ('lf0', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','LF0 Faz0','period','2095-2096','location_id',(select id from t99_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2095-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','g1','label','Grup1','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('99601000-0000-0000-0000-000000000003'))),
      'priority_tiers', jsonb_build_array(), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t99_lot where name='lf0')));

select public.lottery_unlock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t99_lot where name='lf0'),
  'unlock_reason_code','veri_duzeltme'));

select is(
  (select status from lotteries where id=(select id from t99_lot where name='lf0')),
  'draft', 'LF0: kilit acildiktan sonra draft (Faz 0 on-kosulu)');

-- ════════════════════════════════════════════════════════════════════
-- LA — yalnız kilitli, show_initials=false (Faz A, baş harfsiz).
-- ════════════════════════════════════════════════════════════════════
insert into t99_lot values ('la', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','LA Faz A initials-off','period','2096-2097','location_id',(select id from t99_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2096-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','g1','label','Grup1','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('99601000-0000-0000-0000-000000000004'))),
      'priority_tiers', jsonb_build_array(), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t99_lot where name='la')));

-- ════════════════════════════════════════════════════════════════════
-- LB — yalnız kilitli, show_initials=true (Faz A, baş harfli).
-- ════════════════════════════════════════════════════════════════════
insert into t99_lot values ('lb', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','LB Faz A initials-on','period','2097-2098','location_id',(select id from t99_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2097-09-30', 'show_initials', true,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','g1','label','Grup1','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('99601000-0000-0000-0000-000000000005'))),
      'priority_tiers', jsonb_build_array(), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t99_lot where name='lb')));

-- ════════════════════════════════════════════════════════════════════
-- LV2 — kilit→çekim→onay (Faz B/C ana senaryo).
-- ════════════════════════════════════════════════════════════════════
insert into t99_lot values ('lv2', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','LV2 Ana Senaryo','period','2098-2099','location_id',(select id from t99_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2098-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','g1','label','Grup1','min_months',0,'max_months',120,
        'quota',3,'reserve_count',1,'class_ids', jsonb_build_array('99601000-0000-0000-0000-000000000001'))),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t99_lot where name='lv2')));

-- P1 kilit-sonrası vazgeçme bayrağı (Y2 otomatik `vacated` üretimi için).
select public.save_application(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'action','withdraw','application_id','99401000-0000-0000-0000-000000000001'));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t99_lot where name='lv2');

create temporary table t99_draw as
select public.lottery_draw(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','actor_id','99000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t99_lot where name='lv2'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
)) as r;

select is((select (r->>'placed')::int from t99_draw), 3, 'LV2 donus: placed=3 (D1 dogrudan + P1+P2 sibling)');
select is((select (r->>'reserve')::int from t99_draw), 1, 'LV2 donus: reserve=1 (R1)');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Çekilmiş ama onaylanmamış hâl — onaydan ÖNCE alınır.
create temporary table t99_cekilmis_durum as
select public.lottery_sahne_durum((select id from t99_lot where name='lv2')) as v;
create temporary table t99_cekilmis_yuk as
select public.lottery_sahne_yuk((select id from t99_lot where name='lv2')) as v;

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t99_lot where name='lv2')))->>'status') = 'approved'),
  'LV2: approve basarili');

reset role;

-- ── Dinamik değerler — LV2 candidate_no/access_code/nonce (sıra ŞANSA
--    bağlı, akis_d ilkesi AYNEN: yalnız KÜME üyeliği sabit). ────────────
create temporary table t99_entry_p1 as
select e.candidate_no, e.age_group_key, s.access_code, s.nonce
from lottery_entries e join lottery_entry_secrets s on s.entry_id = e.id
where e.lottery_id = (select id from t99_lot where name='lv2') and e.application_id = '99401000-0000-0000-0000-000000000001';

-- ════════════════════════════════════════════════════════════════════
-- LV1 — v1 geçmiş veri simülasyonu (DOĞRUDAN INSERT).
-- ════════════════════════════════════════════════════════════════════
insert into lotteries (
  id, organization_id, period, title, quota, reserve_count, criteria, status,
  seed, seed_hash, result_hash, locked_at, drawn_at, verify_code, created_by
) values (
  '99501000-0000-0000-0000-000000000006','99101010-1010-1010-1010-101010101011','2000-2001','LV1 Gecmis Kura',
  3, 1, '{}'::jsonb, 'drawn',
  'aabbccdd', 'deadbeef00', 'cafebabe00', now() - interval '5 years', now() - interval '5 years',
  '99v1v1v1v1v1v1v1','99000000-0000-0000-0000-000000000001'
);
insert into lottery_snapshots (organization_id, lottery_id, payload, payload_hash) values (
  '99101010-1010-1010-1010-101010101011','99501000-0000-0000-0000-000000000006','[]'::jsonb,'99snapshothashv1'
);

-- ════════════════════════════════════════════════════════════════════
-- Olumlu yol — yükler SAHİP oturumuyla alınır (uygulamanın çağırdığı gibi:
-- authenticated rolü + oturum kimliği), sonra ölçülür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
create temporary table t99_lf0_status as
select public.lottery_sahne_durum((select id from t99_lot where name='lf0')) as v;
create temporary table t99_lf0_payload as
select public.lottery_sahne_yuk((select id from t99_lot where name='lf0')) as v;
create temporary table t99_la_status as
select public.lottery_sahne_durum((select id from t99_lot where name='la')) as v;
create temporary table t99_la_payload as
select public.lottery_sahne_yuk((select id from t99_lot where name='la')) as v;
create temporary table t99_lb_payload as
select public.lottery_sahne_yuk((select id from t99_lot where name='lb')) as v;
create temporary table t99_lv2_status as
select public.lottery_sahne_durum((select id from t99_lot where name='lv2')) as v;
create temporary table t99_lv2_payload as
select public.lottery_sahne_yuk((select id from t99_lot where name='lv2')) as v;
create temporary table t99_lv1_payload as
select public.lottery_sahne_yuk('99501000-0000-0000-0000-000000000006') as v;
reset role;

-- ── Anahtar kümeleri — düşen iki işlevin katalog gövdesindeki kümelerle BİREBİR. ──
select set_eq(
  $$select jsonb_object_keys(v) from t99_lf0_status$$,
  array['status','lock_no','unlock_count','event_count','server_now'],
  'anahtar kumesi: durum, kilidi acilmis taslak — tam bes anahtar');
select set_eq(
  $$select jsonb_object_keys(v) from t99_la_status$$,
  array['status','ceremony_stage','ceremony_at','server_now','drawn_at','approved_at','lock_no','unlock_count',
        'event_count','public_until'],
  'anahtar kumesi: durum, kilitli');
select set_eq(
  $$select jsonb_object_keys(v) from t99_cekilmis_durum$$,
  $$select jsonb_object_keys(v) from t99_la_status$$,
  'anahtar kumesi: durum, cekilmis = kilitli');
select set_eq(
  $$select jsonb_object_keys(v) from t99_lv2_status$$,
  $$select jsonb_object_keys(v) from t99_la_status$$,
  'anahtar kumesi: durum, onayli = kilitli');
select set_eq(
  $$select jsonb_object_keys(v) from t99_lf0_payload$$,
  array['title','period','status','ceremony_stage','ceremony_at','locked_at','drawn_at','approved_at','lock_no',
        'unlock_count','rules_hash','payload_hash','seed_hash','beacon_chain','beacon_round','public_until',
        'commission_members','events'],
  'anahtar kumesi: yuk, kilidi acilmis taslak — aday listesi ve sonuc YOK');
select set_eq(
  $$select jsonb_object_keys(v) from t99_la_payload$$,
  array['title','period','status','ceremony_stage','ceremony_at','locked_at','drawn_at','approved_at','lock_no',
        'unlock_count','rules_hash','payload_hash','seed_hash','beacon_chain','beacon_round','public_until',
        'commission_members','events','payload','entries'],
  'anahtar kumesi: yuk, kilitli — aday listesi VAR, sonuc ve aciklama kumesi YOK');
select set_eq(
  $$select jsonb_object_keys(v) from t99_cekilmis_yuk$$,
  array['title','period','status','ceremony_stage','ceremony_at','locked_at','drawn_at','approved_at','lock_no',
        'unlock_count','rules_hash','payload_hash','seed_hash','beacon_chain','beacon_round','public_until',
        'commission_members','events','payload','entries','results','placement_events','seed','beacon_signature',
        'beacon_randomness','beacon_mode','salon_entropy','salon_entropy_method','mix_seed','result_hash',
        'assignment_hash'],
  'anahtar kumesi: yuk, cekilmis — aciklama kumesi VAR');
select set_eq(
  $$select jsonb_object_keys(v) from t99_lv2_payload$$,
  $$select jsonb_object_keys(v) from t99_cekilmis_yuk$$,
  'anahtar kumesi: yuk, onayli = cekilmis');
select set_eq(
  $$select jsonb_object_keys(v) from t99_lv1_payload$$,
  array['engine','okul_adi','kura_basligi','donem','kontenjan','yedek_sayisi','payload_hash','seed_hash','seed',
        'result_hash','locked_at','drawn_at','status'],
  'anahtar kumesi: yuk, eski bicim (v1)');

-- ════════════════════════════════════════════════════════════════════
-- Olumsuz yol — yetkisiz ve kura_bulunamadi.
-- ════════════════════════════════════════════════════════════════════
select is((select status from lotteries where id=(select id from t99_lot where name='ld')), 'draft', 'LD: draft, hic kilitlenmedi');
select is((select unlock_count from lotteries where id=(select id from t99_lot where name='ld')), 0, 'LD: unlock_count=0');

set local role authenticated;
select throws_ok(
  $$select public.lottery_sahne_durum('99501000-0000-0000-0000-0000000000ff')$$,
  'P0001','kura_bulunamadi', 'durum: uydurma kimlik -> kura_bulunamadi');
select throws_ok(
  $$select public.lottery_sahne_yuk('99501000-0000-0000-0000-0000000000ff')$$,
  'P0001','kura_bulunamadi', 'yuk: uydurma kimlik -> kura_bulunamadi');
select throws_ok(
  $$select public.lottery_sahne_durum(null)$$,
  'P0001','kura_bulunamadi', 'durum: NULL kimlik -> kura_bulunamadi');
select throws_ok(
  $$select public.lottery_sahne_yuk(null)$$,
  'P0001','kura_bulunamadi', 'yuk: NULL kimlik -> kura_bulunamadi');
select throws_ok(
  $$select public.lottery_sahne_durum((select id from t99_lot where name='ld'))$$,
  'P0001','kura_bulunamadi', 'durum: hic kilitlenmemis taslak -> kura_bulunamadi (satir var, unlock_count=0)');
select throws_ok(
  $$select public.lottery_sahne_yuk((select id from t99_lot where name='ld'))$$,
  'P0001','kura_bulunamadi', 'yuk: hic kilitlenmemis taslak -> kura_bulunamadi (satir var, unlock_count=0)');

-- Üyeliği olmayan oturumlu kullanıcı (olumlu ikizi: yukarıdaki sahip çağrıları).
select set_config('request.jwt.claims','{"sub":"99000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$select public.lottery_sahne_durum((select id from t99_lot where name='la'))$$,
  'P0001','yetkisiz', 'durum: uyeligi olmayan oturum, kilitli kura -> yetkisiz');
select throws_ok(
  $$select public.lottery_sahne_yuk((select id from t99_lot where name='la'))$$,
  'P0001','yetkisiz', 'yuk: uyeligi olmayan oturum, kilitli kura -> yetkisiz');
select throws_ok(
  $$select public.lottery_sahne_durum((select id from t99_lot where name='lv2'))$$,
  'P0001','yetkisiz', 'durum: uyeligi olmayan oturum, onayli kura -> yetkisiz');
select throws_ok(
  $$select public.lottery_sahne_yuk((select id from t99_lot where name='lv2'))$$,
  'P0001','yetkisiz', 'yuk: uyeligi olmayan oturum, onayli kura -> yetkisiz');

-- Kimliği olmayan authenticated oturum (auth.uid() NULL): yetki kapısı NULL üzerinden geçilemez.
select set_config('request.jwt.claims','{"role":"authenticated"}', true);
select throws_ok(
  $$select public.lottery_sahne_yuk((select id from t99_lot where name='la'))$$,
  'P0001','yetkisiz', 'yuk: oturum kimligi yok (auth.uid NULL) -> yetkisiz');
select set_config('request.jwt.claims','{"sub":"99000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Faz 0 (LF0) — durum/yük yalnız alt küme.
-- ════════════════════════════════════════════════════════════════════
select is((select v->>'status' from t99_lf0_status), 'draft', 'Faz0 durum: status=draft');
select is(((select v->>'unlock_count' from t99_lf0_status))::int, 1, 'Faz0 durum: unlock_count=1');
select is(((select v->>'lock_no' from t99_lf0_status))::int, 1, 'Faz0 durum: lock_no=1 (unlock lock_no SIFIRLAMAZ)');

select is((select v->>'status' from t99_lf0_payload), 'draft', 'Faz0 yuk: status=draft');
select ok(not (select v ? 'payload' from t99_lf0_payload), 'Faz0 yuk: `payload` anahtari YOK (aday listesi gizli)');
select ok(not (select v ? 'entries' from t99_lf0_payload), 'Faz0 yuk: `entries` anahtari YOK');
-- Faz 0'da `events` DÖNER (zaman çizelgesi: kilit → kilit açıldı: gerekçe
-- kodu); taahhüt/aday listesi (payload/entries/results/placement_events/
-- reveal-seti) gizli kalır.
select is(
  (select count(*)::int from t99_lf0_payload, jsonb_array_elements(v->'events') ev where ev->>'kind' = 'locked'), 1,
  'Faz0 events: locked olayi VAR');
select is(
  (select count(*)::int from t99_lf0_payload, jsonb_array_elements(v->'events') ev where ev->>'kind' = 'unlocked'), 1,
  'Faz0 events: unlocked olayi VAR');
select is(
  (select ev->'payload'->>'reason_code' from t99_lf0_payload, jsonb_array_elements(v->'events') ev where ev->>'kind' = 'unlocked'),
  'veri_duzeltme', 'Faz0 events: unlocked.reason_code dogru');
select ok(
  (select (ev->'payload'->'previous') ? 'rules_hash' from t99_lf0_payload, jsonb_array_elements(v->'events') ev where ev->>'kind' = 'unlocked'),
  'Faz0 events: unlocked.payload.previous.rules_hash VAR (yalnız HASH, kisisel veri degil)');
select ok(not (select v ? 'results' from t99_lf0_payload), 'Faz0 yuk: `results` anahtari YOK');
select ok(not (select v ? 'seed' from t99_lf0_payload), 'Faz0 yuk: `seed` (reveal) YOK');
select is((select v->>'rules_hash' from t99_lf0_payload), null, 'Faz0 yuk: rules_hash NULL (unlock reset)');
select is((select v->>'payload_hash' from t99_lf0_payload), null, 'Faz0 yuk: payload_hash NULL (taahhut gizli)');

-- ════════════════════════════════════════════════════════════════════
-- Faz A (LA) — locked, show_initials=false.
-- ════════════════════════════════════════════════════════════════════
select is((select v->>'status' from t99_la_status), 'locked', 'LA durum: locked');
select ok(((select v->>'event_count' from t99_la_status))::int >= 2, 'LA durum: event_count >= 2 (locked+beacon_pinned)');
select is(
  ((select v->>'event_count' from t99_la_status))::int,
  (select count(*)::int from lottery_events where lottery_id=(select id from t99_lot where name='la')),
  'LA durum: event_count gercek satir sayisiyla BIREBIR esit');

select is((select v->>'status' from t99_la_payload), 'locked', 'LA yuk: locked');
select ok((select v ? 'payload' from t99_la_payload), 'LA yuk: `payload` VAR (locked''dan itibaren)');
select ok((select v ? 'entries' from t99_la_payload), 'LA yuk: `entries` VAR');
select ok((select v ? 'events' from t99_la_payload), 'LA yuk: `events` VAR');
select ok(not (select v ? 'results' from t99_la_payload), 'LA yuk: `results` YOK (henuz cekilmedi)');
select ok(not (select v ? 'placement_events' from t99_la_payload), 'LA yuk: `placement_events` YOK');
select ok(not (select v ? 'seed' from t99_la_payload), 'LA yuk: `seed` YOK (locked''ta reveal seti YOK)');
select is((select jsonb_array_length(v->'entries') from t99_la_payload), 1, 'LA yuk: entries[] uzunlugu=1');
select ok(not ((select v->'entries'->0 from t99_la_payload) ? 'initials'), 'LA yuk: entries[0] initials YOK (ayar kapali)');
select ok((select (v->'entries'->0) ? 'candidate_no' from t99_la_payload), 'LA yuk: entries[0] candidate_no VAR');
select ok((select (v->'entries'->0) ? 'group' from t99_la_payload), 'LA yuk: entries[0] group VAR');
select is((select v->'payload'->'rules'->>'version' from t99_la_payload), '2', 'LA yuk: payload.rules.version=2 (tam criteria)');
select ok((select v->'payload'->'rules' ? 'age_groups' from t99_la_payload), 'LA yuk: payload.rules.age_groups VAR (grup key->label kaynagi)');

-- ════════════════════════════════════════════════════════════════════
-- Faz A (LB) — locked, show_initials=true.
-- ════════════════════════════════════════════════════════════════════
select ok((select (v->'entries'->0) ? 'initials' from t99_lb_payload), 'LB yuk: entries[0] initials VAR (ayar acik)');
select is((select v->'entries'->0->>'initials' from t99_lb_payload), 'A.L.', 'LB yuk: initials degeri cocugun bas harfleridir (A.L.)');

-- ════════════════════════════════════════════════════════════════════
-- Faz B/C (LV2) — drawn, sonra approved tam yük.
-- ════════════════════════════════════════════════════════════════════
select is((select v->>'status' from t99_cekilmis_durum), 'drawn', 'LV2 durum (onaydan once): status=drawn');
select is((select v->>'status' from t99_cekilmis_yuk), 'drawn', 'LV2 yuk (onaydan once): status=drawn');
select is((select jsonb_array_length(v->'results') from t99_cekilmis_yuk), 4, 'LV2 yuk (onaydan once): results[] uzunlugu=4');
select is((select v->>'status' from t99_lv2_status), 'approved', 'LV2 durum: status=approved');
select is((select v->>'status' from t99_lv2_payload), 'approved', 'LV2 yuk: status=approved');
select ok((select v->>'seed' from t99_lv2_payload) is not null, 'LV2 yuk: `seed` DOLU (drawn/approved reveal seti)');
select ok((select v->>'beacon_signature' from t99_lv2_payload) is not null, 'LV2 yuk: beacon_signature DOLU');
select ok((select v->>'result_hash' from t99_lv2_payload) is not null, 'LV2 yuk: result_hash DOLU');
select ok((select v->>'assignment_hash' from t99_lv2_payload) is not null, 'LV2 yuk: assignment_hash DOLU');
select is((select jsonb_array_length(v->'results') from t99_lv2_payload), 4, 'LV2 yuk: results[] uzunlugu=4 (D1 dogrudan+2 sibling placed+1 reserve)');
select is((select jsonb_array_length(v->'entries') from t99_lv2_payload), 4, 'LV2 yuk: entries[] uzunlugu=4');
select is(
  (select count(*)::int from t99_lv2_payload, jsonb_array_elements(v->'results') r where r->>'outcome'='placed' and r->>'kind'='kura'), 2,
  'LV2 yuk: iki placed sonuc, kind=kura (P1+P2 sibling)');
select is(
  (select count(*)::int from t99_lv2_payload, jsonb_array_elements(v->'results') r where r->>'outcome'='placed' and r->>'kind'='dogrudan'), 1,
  'LV2 yuk: bir placed sonuc, kind=dogrudan (D1)');
select is(
  (select count(*)::int from t99_lv2_payload, jsonb_array_elements(v->'results') r where r->>'outcome'='reserve'), 1,
  'LV2 yuk: bir reserve sonuc');
select is(
  (select distinct r->>'class_name' from t99_lv2_payload, jsonb_array_elements(v->'results') r where r->>'outcome'='placed'),
  '99 cA', 'LV2 yuk: placed sonuclarin (dogrudan dahil) class_name''i "99 cA" (JOIN dogru)');
-- placement_events (Y2 otomatik vacated) — P1'in kendi candidate_no'su.
select is((select jsonb_array_length(v->'placement_events') from t99_lv2_payload), 1, 'LV2 yuk: placement_events[] uzunlugu=1 (P1 vacated)');
select is(
  (select v->'placement_events'->0->>'kind' from t99_lv2_payload), 'vacated',
  'LV2 yuk: placement_events[0].kind=vacated');
select is(
  ((select v->'placement_events'->0->>'from_candidate_no' from t99_lv2_payload))::int,
  (select candidate_no from t99_entry_p1),
  'LV2 yuk: placement_events[0].from_candidate_no = P1''nin candidate_no''su');
select is(
  (select v->'placement_events'->0->>'class_name' from t99_lv2_payload), '99 cA',
  'LV2 yuk: placement_events[0].class_name = "99 cA"');
select ok(not ((select v->'placement_events'->0 from t99_lv2_payload) ? 'application_id'), 'LV2 yuk: placement_events[0] application_id YOK');
select ok(not ((select v->'placement_events'->0 from t99_lv2_payload) ? 'note'), 'LV2 yuk: placement_events[0] note YOK');
select ok(not ((select v->'placement_events'->0 from t99_lv2_payload) ? 'class_id'), 'LV2 yuk: placement_events[0] class_id YOK (yalnız class_name)');
select ok((select (v->'results'->0) ? 'class_id' from t99_lv2_payload), 'LV2 yuk: results[0] class_id VAR (spec bunu ACIKCA ister)');
select is((select v->>'ceremony_stage' from t99_lv2_payload), 'cekildi', 'LV2 yuk: ceremony_stage=cekildi');
select is(((select v->>'lock_no' from t99_lv2_payload))::int, 1, 'LV2 yuk: lock_no=1');
select ok((select v->>'drawn_at' from t99_lv2_payload) is not null, 'LV2 yuk: drawn_at dolu');
select ok((select v->>'approved_at' from t99_lv2_payload) is not null, 'LV2 yuk: approved_at dolu');

-- ── Kişisel veri taraması — allowlist DIŞI hiçbir anahtar/isim/gizli deger sızmadı. ─
select ok(
  (select v::text from t99_lv2_payload) !~ '"application_id"',
  'LV2 yuk kisisel veri: application_id anahtari HICBIR YERDE yok');
select ok(
  (select v::text from t99_lv2_payload) !~ '"nonce"',
  'LV2 yuk kisisel veri: nonce anahtari yok');
select ok(
  (select v::text from t99_lv2_payload) !~ '"access_code"',
  'LV2 yuk kisisel veri: access_code anahtari yok');
select ok(
  (select v::text from t99_lv2_payload) !~ '"minutes_url"',
  'LV2 yuk kisisel veri: minutes_url anahtari yok');
select ok(
  (select v::text from t99_lv2_payload) !~ '"created_by"',
  'LV2 yuk kisisel veri: created_by anahtari yok');
select ok(
  (select v::text from t99_lv2_payload) !~ '(GizliAdSoyad|KamuyaSizmaz)',
  'LV2 yuk kisisel veri: hicbir cocuk adi ya da soyadi metinde GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ 'Veli(P1|P2|R1|H1)Gizli',
  'LV2 yuk kisisel veri: veli adi metinde GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ (select access_code from t99_entry_p1),
  'LV2 yuk kisisel veri: P1''in erisim kodu metinde GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ (select nonce from t99_entry_p1),
  'LV2 yuk kisisel veri: P1''in nonce''u metinde GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ 'ozel_egitim',
  'LV2 yuk kisisel veri: ham `ozel_egitim` gerekce kodu (OZEL NITELIKLI VERI) metinde HIC GECMIYOR (D1 dogrudan aday olsa da)');
select ok(
  (select v::text from t99_lv2_payload) !~ 'VeliD1Gizli',
  'LV2 yuk kisisel veri: D1''in veli adi metinde GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ '2093-01-',
  'LV2 yuk kisisel veri: dogum tarihi metinde GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ '(0555999|"[0-9]{11}")',
  'LV2 yuk kisisel veri: telefon ya da 11 haneli kimlik no degeri GECMIYOR');
select ok(
  (select v::text from t99_lv2_payload) !~ '99401000-',
  'LV2 yuk kisisel veri: basvuru kimligi degeri metinde GECMIYOR');
select ok(
  (select string_agg(v::text, ' ') from
    (select v from t99_lf0_payload union all select v from t99_la_payload union all select v from t99_lb_payload) y)
    !~ '(Veli(LF0|LA|LB)|"Aday"|2093-01-|0555999|99401000-|"application_id"|"nonce"|"access_code")',
  'LF0/LA/LB yukleri kisisel veri: ad, dogum tarihi, telefon, basvuru kimligi ve gizli anahtar YOK');

-- ── v1 modu (LV1 — DOĞRUDAN INSERT). ────────────────────────────────
select is((select v->>'engine' from t99_lv1_payload), 'v1', 'LV1 yuk: engine=v1 (uyum modu)');
select is((select v->>'kura_basligi' from t99_lv1_payload), 'LV1 Gecmis Kura', 'LV1 yuk: kura_basligi dogru');
select is((select v->>'seed' from t99_lv1_payload), 'aabbccdd', 'LV1 yuk: seed dogru');
select is((select v->>'status' from t99_lv1_payload), 'drawn', 'LV1 yuk: status=drawn');
select is((select v->>'okul_adi' from t99_lv1_payload), 'Okul 99', 'LV1 yuk: okul_adi JOIN''den');

-- ════════════════════════════════════════════════════════════════════
-- Süre kapısı YOK — public_until geçmişe çekilir (superuser), yük ve durum yine döner.
-- ════════════════════════════════════════════════════════════════════
update lotteries set public_until = now() - interval '1 day' where id = (select id from t99_lot where name='lv2');

set local role authenticated;
select lives_ok(
  $$select public.lottery_sahne_yuk((select id from t99_lot where name='lv2'))$$,
  'yuk: public_until gecmis, hata YOK');
select is(
  (select jsonb_array_length(public.lottery_sahne_yuk((select id from t99_lot where name='lv2'))->'results')), 4,
  'yuk: public_until gecmis, sonuc listesi yine TAM');
select is(
  (public.lottery_sahne_durum((select id from t99_lot where name='lv2'))->>'public_until')::timestamptz < now(),
  true, 'durum: gecmis public_until degeri yanitta tasinir');
reset role;

-- ════════════════════════════════════════════════════════════════════
-- verify_code sütunu ve üretimi durur (K-Y7-20): kilit her kuraya ayrı kod yazar.
-- ════════════════════════════════════════════════════════════════════
select isnt(
  (select verify_code from lotteries where id=(select id from t99_lot where name='la')),
  (select verify_code from lotteries where id=(select id from t99_lot where name='lb')),
  'LA ve LB FARKLI verify_code tasir (uretim degismedi)');

select * from finish();
rollback;
