-- G41 Görev 8 — kilit ailesi RPC'leri: lottery_validate/lottery_lock/
-- lottery_unlock/lottery_reschedule/lottery_set_stage. Kaynak:
-- docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4.1, §4.3, §4.6,
-- §4.7, §5.2, §5.6; .superpowers/sdd/2026-08-27-g41-kura-v2/task-8-brief.md.
--
-- "_a"/"_b" adlandırması 96_g41_sema_a.sql/96_g41_sema_b.sql emsali AYNEN —
-- 98_g41_akis_a.sql (Görev 7) ZATEN 1500+ satır; bu dosya AYRI, kendi
-- fikstürleriyle (org B99, prefix '99…') izole bir dosyadır — ID çakışması
-- riski YOK (98_g41_akis_a.sql yalnız '98…' prefix'i kullanır).
--
-- Kapsam: lottery_validate dry-run sözleşmesi (raise etmez) + §4.7 doğrulama
-- kod matrisi (12 hata + 3 uyarı, iki "bozuk" kura ile — hatalar TEK
-- validate çağrısında BİRİKİR), mutlu yol kilit (entries/candidate_no/
-- nonce/access_code/payload_hash/beacon_round/snapshot/olaylar/PII kapısı/
-- family_group_no/tier_index), kura_kilitli (lock sonrası save_application
-- reddi), E6 yeniden-kilit koruması (unlock→başvuru çek/ekle→tekrar lock),
-- unlock (secrets silinir, entries/snapshots kalır, kolonlar null,
-- withdrawn_after_lock→withdrawn, önceki-hash olayı), reschedule (aralık
-- kapısı + round yeniden + stage reset), set_stage matrisi (ileri/geri/
-- failed/cekildi reddi), toren_saati_gecti, lokasyon count assert'leri
-- (events/unmet/placement — kontrolör kararı e), ACL negatifleri.

begin;
create extension if not exists pgtap with schema extensions;
select plan(140); -- Y5-4b: 143→140 — teacher T yetenek negatifleri (48, 49, 50) ve teacher üyeliği kalktı; 140 (postgres, actor_id) üyeliksiz T ile kalır

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — Org B99 (pro, active, lottery:true): owner O, admin K (Y5-4'ten
-- beri iki kampüsü de görür). İki lokasyon: Merkez (otomatik) + Kampus2 (elle).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa99-0000-0000-0000-000000000001','authenticated','authenticated','owner-b99@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb99-0000-0000-0000-000000000001','authenticated','authenticated','admin-k99@test.local', now()),
  -- B5 (duzeltme turu 1, kontrolor karari): 'lottery.manage' YETENEGI
  -- OLMAYAN hesap T. Y5-4b: T'nin teacher üyeliği kalktı; T bu okulda
  -- üyeliksizdir (140: actor_id kapısı üyeliği olmayan aktörü reddeder).
  ('00000000-0000-0000-0000-000000000000','cccccc99-0000-0000-0000-000000000001','authenticated','authenticated','teacher-t99@test.local', now());

insert into organizations (id, name, slug) values
  ('99101010-1010-1010-1010-101010101011','Okul B99','okul-b99-test');

-- Y5-4: BAŞKA OKUL fikstürü (C99, otomatik Merkez + bir kura). K artık B99'un
-- iki kampüsünü de görür; K'nin yazma kapısı negatifleri (45-47, 139) bu
-- okulun kurasıyla sınanır (ana kurada olumlu çağrı kilit / erteleme / aşama
-- zincirini bozardı).
insert into organizations (id, name, slug) values
  ('99101010-1010-1010-1010-101010101013','Okul C99','okul-c99-test');
insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id) values
  ('99c01010-0000-0000-0000-000000000001','99101010-1010-1010-1010-101010101013','2093-2094','C99 Kura',5,'draft',
   'aaaaaa99-0000-0000-0000-000000000001',
   (select id from locations where organization_id = '99101010-1010-1010-1010-101010101013' and name = 'Merkez'));

-- Bu tablo `postgres` (oturumun varsayılan rolü) altında yaratılır ama
-- AŞAĞIDA `authenticated`e SELECT verilir — 98_g41_akis_a.sql'in t98_*
-- emsali `set local role authenticated`TEN SONRA yaratıldığı için sahiplik
-- zaten authenticated'tı; burada organizations/locations/classes/
-- applications KURULUMU postgres gerektirdiğinden (authenticated'ın bu
-- tablolara doğrudan INSERT hakkı YOK — DEFINER RPC'siz), tablo ERKEN
-- yaratılır ve AÇIKÇA grant edilir.
create temporary table t99b_loc (name text primary key, id uuid);
insert into t99b_loc values ('merkez', (select id from locations where organization_id = '99101010-1010-1010-1010-101010101011' limit 1));

-- Kampus2 — B99'un ikinci kampüsü. Y5-4: kampüs–hesap eşlemesi ve otomatik
-- atama tetikleyicisi kalktı; K (admin) okulun BÜTÜN kampüslerini görür.
insert into locations (id, organization_id, name) values
  ('99201010-1010-1010-1010-101010101012','99101010-1010-1010-1010-101010101011','Kampus2');
insert into t99b_loc values ('kampus2', '99201010-1010-1010-1010-101010101012');
grant select on t99b_loc to authenticated;

insert into organization_members (organization_id, user_id, role, status) values
  ('99101010-1010-1010-1010-101010101011','aaaaaa99-0000-0000-0000-000000000001','owner','active'),
  ('99101010-1010-1010-1010-101010101011','bbbbbb99-0000-0000-0000-000000000001','admin','active');

-- Y5-4: T ve K için kampüs atama satırları (user_locations) kalktı — tablo
-- yok. K iki kampüsü de görür. Y5-4b: T'nin teacher üyeliği kalktı; T hesabı
-- üyeliksiz kalır (yalnız 140'taki actor_id kapısında kullanılır).

-- Sınıflar — Merkez'de dokuz, biri (cA2) Kampus2'de (sinif_lokasyon_uyumsuz için).
insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('99301010-0000-0000-0000-000000000001','99101010-1010-1010-1010-101010101011','A99 cA1','2071-2072',5,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000002','99101010-1010-1010-1010-101010101011','A99 cA2','2071-2072',5,(select id from t99b_loc where name='kampus2')),
  ('99301010-0000-0000-0000-000000000003','99101010-1010-1010-1010-101010101011','A99 cA3','2099-2100',5,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000004','99101010-1010-1010-1010-101010101011','A99 cA4','2071-2072',25,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000005','99101010-1010-1010-1010-101010101011','B99 cB1','2073-2074',25,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000006','99101010-1010-1010-1010-101010101011','B99 cB2','2073-2074',10,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000007','99101010-1010-1010-1010-101010101011','E99 cE1','2075-2076',20,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000008','99101010-1010-1010-1010-101010101011','M99 cM1','2077-2078',10,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000009','99101010-1010-1010-1010-101010101011','T99 cT1','2079-2080',10,(select id from t99b_loc where name='merkez'));

-- Başvurular — DOĞRUDAN INSERT (98_g41_akis_a.sql emsali; save_application'ın
-- birth_date<=now() kapısı bu dosyanın kurgusal ileri-tarih dönemleriyle
-- (2071…2080) çelişir — RPC kontratı bu dosyanın konusu DEĞİL).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position, position_reason_code, special_education, consent_health_data, priority_flags
) values
  -- BROKEN-A havuzu (2071-2072) — yalnız yapısal/zamanlama hatalarını sınamak
  -- için; iki sade havuz adayı yeterli.
  ('99401010-0000-0000-0000-000000010001','99101010-1010-1010-1010-101010101011','2071-2072','A99','Bir','2067-06-15','VeliA1','05559901',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{}'),
  ('99401010-0000-0000-0000-000000010002','99101010-1010-1010-1010-101010101011','2071-2072','A99','Iki','2067-01-15','VeliA2','05559902',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{}'),
  -- BROKEN-B havuzu (2073-2074): üç doğrudan (SE'li, biri ertelenmiş-yaş
  -- uyumsuz), bir havuz (aile grubu tek üyeli), bir havuz (grup dışı yaş).
  ('99401010-0000-0000-0000-000000020001','99101010-1010-1010-1010-101010101011','2073-2074','B99','Bir','2068-09-30','VeliB1','05559911',(select id from t99b_loc where name='merkez'),'male','dogrudan','sehit_gazi',true,true,'{}'),
  ('99401010-0000-0000-0000-000000020002','99101010-1010-1010-1010-101010101011','2073-2074','B99','Iki','2068-08-30','VeliB2','05559912',(select id from t99b_loc where name='merkez'),'female','dogrudan','sehit_gazi',true,true,'{}'),
  ('99401010-0000-0000-0000-000000020003','99101010-1010-1010-1010-101010101011','2073-2074','B99','Uc','2068-07-30','VeliB3','05559913',(select id from t99b_loc where name='merkez'),'male','dogrudan','sehit_gazi',true,true,'{"deferred_first_grade":true}'),
  ('99401010-0000-0000-0000-000000020004','99101010-1010-1010-1010-101010101011','2073-2074','B99','Dort','2068-06-30','VeliB4','05559914',(select id from t99b_loc where name='merkez'),'female','havuz',null,false,false,'{}'),
  ('99401010-0000-0000-0000-000000020005','99101010-1010-1010-1010-101010101011','2073-2074','B99','Bes','2072-01-30','VeliB5','05559915',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{}'),
  -- MAIN havuzu (2077-2078): M1+M2 aile (sibling), M3/M4/M5 sade.
  ('99401010-0000-0000-0000-000000030001','99101010-1010-1010-1010-101010101011','2077-2078','M99','Bir','2072-09-30','VeliM1','05559921',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{"sibling":true}'),
  ('99401010-0000-0000-0000-000000030002','99101010-1010-1010-1010-101010101011','2077-2078','M99','Iki','2072-08-30','VeliM2','05559922',(select id from t99b_loc where name='merkez'),'female','havuz',null,false,false,'{"sibling":true}'),
  ('99401010-0000-0000-0000-000000030003','99101010-1010-1010-1010-101010101011','2077-2078','M99','Uc','2072-07-30','VeliM3','05559923',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{}'),
  ('99401010-0000-0000-0000-000000030004','99101010-1010-1010-1010-101010101011','2077-2078','M99','Dort','2072-06-30','VeliM4','05559924',(select id from t99b_loc where name='merkez'),'female','havuz',null,false,false,'{}'),
  ('99401010-0000-0000-0000-000000030005','99101010-1010-1010-1010-101010101011','2077-2078','M99','Bes','2072-05-30','VeliM5','05559925',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{}'),
  -- TOREN havuzu (2079-2080)
  ('99401010-0000-0000-0000-000000040001','99101010-1010-1010-1010-101010101011','2079-2080','T99','Bir','2074-09-30','VeliT1','05559931',(select id from t99b_loc where name='merkez'),'male','havuz',null,false,false,'{}');

reset role;

-- pg_temp yardımcı — jsonb hata/uyarı dizisinde kod var mı.
create function pg_temp.has_code(p_arr jsonb, p_code text) returns boolean
language sql as $$
  select coalesce(bool_or(h->>'code' = p_code), false) from jsonb_array_elements(coalesce(p_arr, '[]'::jsonb)) h;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- BROKEN-B aile grubu (B4 tek üyeli — aile_uye_sayisi <2).
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','create',
  'application_id','99401010-0000-0000-0000-000000020004','draw_together',true,'class_preference','ayni'));

-- MAIN aile grubu (M1+M2 birlikte).
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','create',
  'application_id','99401010-0000-0000-0000-000000030001','draw_together',true,'class_preference','ayni')) as fg_m;
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','join',
  'application_id','99401010-0000-0000-0000-000000030002',
  'family_group_id',(select family_group_id from applications where id='99401010-0000-0000-0000-000000030001')));

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — save_lottery ile taban kuraların (draft) oluşturulması. RPC
-- (validate/lock) fonksiyonlarının VAR OLDUĞU sağlaması + üç kuranın id'leri.
-- ════════════════════════════════════════════════════════════════════

select has_function('public','lottery_validate', array['jsonb'], 'lottery_validate fonksiyonu var');                            -- 1
select has_function('public','lottery_lock', array['jsonb'], 'lottery_lock fonksiyonu var');                                    -- 2
select has_function('public','lottery_unlock', array['jsonb'], 'lottery_unlock fonksiyonu var');                                -- 3
select has_function('public','lottery_reschedule', array['jsonb'], 'lottery_reschedule fonksiyonu var');                        -- 4
select has_function('public','lottery_set_stage', array['jsonb'], 'lottery_set_stage fonksiyonu var');                          -- 5

create temporary table t99b_lot (name text primary key, id uuid);

insert into t99b_lot values ('broken_a', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','Broken A','period','2071-2072','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '5 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2072-06-15', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','genel_a','label','Genel','min_months',0,'max_months',120,
          'quota',40,'reserve_count',2,'class_ids', jsonb_build_array(
            '99301010-0000-0000-0000-000000000001','99301010-0000-0000-0000-000000000002',
            '99301010-0000-0000-0000-000000000003','99301010-0000-0000-0000-000000000004'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

insert into t99b_lot values ('broken_b', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','Broken B','period','2073-2074','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2073-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','buyuk_b','label','Buyuk','min_months',57,'max_months',71,
          'quota',2,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000005')),
        jsonb_build_object('key','kucuk_b','label','Kucuk','min_months',45,'max_months',56,
          'quota',1,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000006'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

insert into t99b_lot values ('havuz_bos', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','Havuz Bos','period','2075-2076','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2075-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','tek_e','label','Tek','min_months',0,'max_months',120,
          'quota',5,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000007'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

insert into t99b_lot values ('main', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','Main','period','2077-2078','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2077-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','tek_m','label','Tek','min_months',36,'max_months',71,
          'quota',10,'reserve_count',2,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000008'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

insert into t99b_lot values ('toren', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','Toren','period','2079-2080','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '15 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2079-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','tek_t','label','Tek','min_months',0,'max_months',120,
          'quota',5,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000009'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

create temporary table t99b_val (name text primary key, result jsonb);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — lottery_validate dry-run sözleşmesi + hata/uyarı kod matrisi.
-- "hatalı kurada raise etmez": plain select (throws_ok DEĞİL) — hata
-- FIRLATILSAYDI bu ifadenin kendisi ERROR ile transaction'ı BOZAR, test
-- BURADA ZATEN BAŞARISIZ OLURDU.
-- ════════════════════════════════════════════════════════════════════

insert into t99b_val values ('broken_a', (
  select public.lottery_validate(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='broken_a')))
));
select ok(true, 'lottery_validate(broken_a) RAISE ETMEDI (dry-run sozlesmesi)');                                                 -- 6
select is((select result->'gecerli' from t99b_val where name='broken_a')::text, 'false', 'broken_a: gecerli=false');            -- 7
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_a'), 'toren_saati_yakin'),
  'broken_a: hata toren_saati_yakin');                                                                                          -- 8
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_a'), 'referans_tarihi_donem_disi'),
  'broken_a: hata referans_tarihi_donem_disi');                                                                                 -- 9
select ok(pg_temp.has_code((select result->'uyarilar' from t99b_val where name='broken_a'), 'referans_gunu_uyari'),
  'broken_a: uyari referans_gunu_uyari');                                                                                       -- 10
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_a'), 'sinif_lokasyon_uyumsuz'),
  'broken_a: hata sinif_lokasyon_uyumsuz (cA2 Kampus2''de)');                                                                   -- 11
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_a'), 'sinif_donem_uyumsuz'),
  'broken_a: hata sinif_donem_uyumsuz (cA3 farkli akademik yil)');                                                              -- 12
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_a'), 'kapasite_yetersiz'),
  'broken_a: hata kapasite_yetersiz (quota=40 > Sigma effective_cap=35)');                                                      -- 13
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_a'), 'ozel_kapasite_20'),
  'broken_a: hata ozel_kapasite_20 (cA4 kapasite=25, ozel sablonu)');                                                           -- 14

insert into t99b_val values ('broken_b', (
  select public.lottery_validate(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='broken_b')))
));
select ok(true, 'lottery_validate(broken_b) RAISE ETMEDI (dry-run sozlesmesi)');                                                 -- 15
select is((select result->'gecerli' from t99b_val where name='broken_b')::text, 'false', 'broken_b: gecerli=false');            -- 16
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_b'), 'yas_grubu_yok'),
  'broken_b: hata yas_grubu_yok (B5, 20 ay)');                                                                                  -- 17
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_b'), 'ertelenmis_bayrak_yas_uyumsuz'),
  'broken_b: hata ertelenmis_bayrak_yas_uyumsuz (B3, 62 ay, bayrakli)');                                                        -- 18
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_b'), 'dogrudan_kontenjan_asimi'),
  'broken_b: hata dogrudan_kontenjan_asimi (3 dogrudan > quota=2)');                                                            -- 19
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_b'), 'kaynastirma_sigmaz'),
  'broken_b: hata kaynastirma_sigmaz (se=3 > 1*2)');                                                                            -- 20
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='broken_b'), 'aile_uye_sayisi'),
  'broken_b: hata aile_uye_sayisi (B4 tek uyeli aile grubu)');                                                                  -- 21
select ok(pg_temp.has_code((select result->'uyarilar' from t99b_val where name='broken_b'), 'kapasite_20_mevzuat_uyarisi'),
  'broken_b: uyari kapasite_20_mevzuat_uyarisi (cB1 kapasite=25, resmi sablonu)');                                              -- 22
select ok(pg_temp.has_code((select result->'uyarilar' from t99b_val where name='broken_b'), 'kucuk_grup_kontenjani_mevzuat_uyarisi'),
  'broken_b: uyari kucuk_grup_kontenjani_mevzuat_uyarisi (buyuk grup 4>quota=2, kucuk grup quota>0)');                          -- 23

insert into t99b_val values ('havuz_bos', (
  select public.lottery_validate(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='havuz_bos')))
));
select ok(true, 'lottery_validate(havuz_bos) RAISE ETMEDI (dry-run sozlesmesi)');                                               -- 24
select ok(pg_temp.has_code((select result->'hatalar' from t99b_val where name='havuz_bos'), 'havuz_bos'),
  'havuz_bos: hata havuz_bos (donemde hic basvuru yok)');                                                                       -- 25

-- lottery_lock hatalar[] doluysa kilit_dogrulama FIRLATIR (dry-run'un
-- AKSİNE) — havuz_bos fikstürüyle.
select throws_ok(
  format($$select public.lottery_lock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s'))$$,
    (select id::text from t99b_lot where name='havuz_bos')),
  'P0001','kilit_dogrulama','lottery_lock(havuz_bos) -> kilit_dogrulama (hatalar[] dolu)');                                     -- 26

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — mutlu yol kilit (MAIN).
-- ════════════════════════════════════════════════════════════════════

select is((select result->'gecerli' from (
  select public.lottery_validate(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='main'))) as result) x)::text,
  'true', 'main: validate temiz havuzda gecerli=true');                                                                        -- 27

create temporary table t99b_lock (name text primary key, result jsonb);
insert into t99b_lock values ('lock1', (
  select public.lottery_lock(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='main')))
));

select is((select result->>'lock_no' from t99b_lock where name='lock1'), '1', 'main lock1: lock_no=1');                        -- 28
select is((select result->>'entry_count' from t99b_lock where name='lock1'), '5', 'main lock1: entry_count=5');                -- 29
select is((select status from lotteries where id=(select id from t99b_lot where name='main')), 'locked',
  'main lock1: status=locked');                                                                                                 -- 30

select is(
  (select count(*)::int from lottery_entries where lottery_id=(select id from t99b_lot where name='main')),
  5, 'main lock1: lottery_entries 5 satir');                                                                                    -- 31
select is(
  (select array_agg(candidate_no order by candidate_no) from lottery_entries where lottery_id=(select id from t99b_lot where name='main')),
  array[1,2,3,4,5], 'main lock1: candidate_no bijektif 1..5');                                                                  -- 32

reset role;
select is(
  (select count(*)::int from lottery_entry_secrets s join lottery_entries e on e.id=s.entry_id
    where e.lottery_id=(select id from t99b_lot where name='main')
      and s.nonce ~ '^[0-9a-f]{16}$' and s.access_code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'),
  5, 'main lock1: 5 entry_secrets, nonce/access_code bicimi dogru');                                                            -- 33

select is(
  (select ls.payload_hash = encode(digest(public.g41_payload_text(ls.payload), 'sha256'), 'hex')
    from lottery_snapshots ls where ls.lottery_id=(select id from t99b_lot where name='main') and ls.lock_no=1),
  true, 'main lock1: payload_hash = g41_payload_text yeniden-hesabi ile ES');                                                   -- 34
-- B4 (duzeltme turu 1, kontrolor karari): rules_hash = sha256(g41_canonical_json(criteria)) BAGIMSIZ yeniden-hesapla ES.
select is(
  (select l.rules_hash = encode(digest(public.g41_canonical_json(l.criteria), 'sha256'), 'hex')
    from lotteries l where l.id=(select id from t99b_lot where name='main')),
  true, 'main lock1 (B4): rules_hash = g41_canonical_json(criteria) yeniden-hesabi ile ES');                                    -- 35
select is(
  (select ls.lock_no from lottery_snapshots ls where ls.lottery_id=(select id from t99b_lot where name='main')),
  1, 'main lock1: TEK snapshot satiri, lock_no=1');                                                                             -- 36

select is(
  (select beacon_round = floor((extract(epoch from ceremony_at) - 1692803367) / 3)::bigint + 1
    from lotteries where id=(select id from t99b_lot where name='main')),
  true, 'main lock1: beacon_round formulu dogru');                                                                              -- 37

select is(
  (select array_agg(kind order by seq) from lottery_events where lottery_id=(select id from t99b_lot where name='main')),
  array['locked','beacon_pinned'], 'main lock1: olaylar [locked,beacon_pinned]');                                               -- 38

-- B3 (duzeltme turu 1, kontrolor karari): olay payload'lari ALAN-BAZLI dogrulanir.
select is(
  (select payload from lottery_events where lottery_id=(select id from t99b_lot where name='main') and kind='locked' and seq=1) =
  jsonb_build_object(
    'lock_no', 1,
    'entry_count', 5,
    'rules_hash', (select rules_hash from lotteries where id=(select id from t99b_lot where name='main')),
    'payload_hash', (select payload_hash from lottery_snapshots where lottery_id=(select id from t99b_lot where name='main') and lock_no=1),
    'seed_hash', (select seed_hash from lotteries where id=(select id from t99b_lot where name='main')),
    'groups', jsonb_build_array(jsonb_build_object('key','tek_m','count',5,'direct',0,'se_count',0))),
  true, 'main lock1 (B3): locked olayi {lock_no,entry_count,rules_hash,payload_hash,seed_hash,groups} ALAN-BAZLI dogru');       -- 39
select is(
  (select payload from lottery_events where lottery_id=(select id from t99b_lot where name='main') and kind='beacon_pinned' and seq=2) =
  jsonb_build_object(
    'chain', 'quicknet',
    'round', (select beacon_round from lotteries where id=(select id from t99b_lot where name='main')),
    'ceremony_at', (select to_jsonb(ceremony_at) from lotteries where id=(select id from t99b_lot where name='main'))),
  true, 'main lock1 (B3): beacon_pinned olayi {chain,round,ceremony_at} ALAN-BAZLI dogru');                                     -- 40

-- B12 (kontrolör kararı): PII kapısı denetimi burada DEĞİL — dosya
-- SONUNDA, bu betiğin ürettiği TÜM lottery_events satırları (main'in
-- locked/beacon_pinned/unlocked/rescheduled zinciri + payload_disc/toren
-- dahil TÜMÜ) üzerinde TEK KAPSAMLI assert olarak koşar (aşağıda).

-- family_group_no + tier_index (M1/M2 aile+sibling -> tier=1; digerleri tier=2).
select is(
  (select count(distinct family_group_no)::int from lottery_entries
    where lottery_id=(select id from t99b_lot where name='main')
      and application_id in ('99401010-0000-0000-0000-000000030001','99401010-0000-0000-0000-000000030002')),
  1, 'main lock1: M1/M2 AYNI family_group_no');                                                                                 -- 41
select is(
  (select count(*)::int from lottery_entries
    where lottery_id=(select id from t99b_lot where name='main')
      and application_id in ('99401010-0000-0000-0000-000000030001','99401010-0000-0000-0000-000000030002')
      and tier_index = 1),
  2, 'main lock1: M1/M2 tier_index=1 (sibling katmani)');                                                                       -- 42
select is(
  (select count(*)::int from lottery_entries
    where lottery_id=(select id from t99b_lot where name='main')
      and application_id in ('99401010-0000-0000-0000-000000030003','99401010-0000-0000-0000-000000030004','99401010-0000-0000-0000-000000030005')
      and tier_index = 2 and family_group_no is null),
  3, 'main lock1: M3/M4/M5 tier_index=2 (rest), family_group_no NULL');                                                         -- 43

-- E6 karşılaştırması için lock1'in M1-M4 (kalacaklar) candidate_no/nonce/
-- access_code'u BURADA yakalanır (unlock/relock'tan ÖNCE) — BÖLÜM E'de
-- lock2 SONRASI aynı satırlarla identity-join ile karşılaştırılır.
create temporary table t99b_e6_before as
select e.application_id, e.candidate_no, s.nonce, s.access_code
from lottery_entries e join lottery_entry_secrets s on s.entry_id = e.id
where e.lottery_id = (select id from t99b_lot where name='main')
  and e.application_id in ('99401010-0000-0000-0000-000000030001','99401010-0000-0000-0000-000000030002',
                            '99401010-0000-0000-0000-000000030003','99401010-0000-0000-0000-000000030004');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — kura_kilitli: lock sonrasi save_application reddi.
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'child_first_name','Yeni','child_last_name','Basvuru','birth_date','2020-01-01',
      'guardian_name','VeliYeni','guardian_phone','05550000000','period','2077-2078'))$$,
  'P0001','kura_kilitli','main locked iken save_application (create) -> kura_kilitli');                                        -- 44

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D2 — B5 (düzeltme turu 1, kontrolör kararı): aktör kapı
-- negatifleri. K (admin — Y5-4'ten beri BAŞKA OKULUN kurasıyla) ve T
-- (Merkez'de ama 'lottery.manage' yeteneği YOK — packages/shared/src/
-- permissions.ts `PERMISSIONS['lottery.manage']` yalnız owner/admin) main'de (Merkez, locked) lock/
-- unlock/reschedule ÇAĞIRAMAZ.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4: K artık B99'un iki kampüsünü de görür; ana kurada olumlu çağrı kilit
-- zincirini bozar (ölçüldü: unlock geçer, dosya düşer). Negatif BAŞKA OKULUN
-- kurasıyla (C99) sınanır: org-korelasyonu kura_bulunamadi ile reddeder.
select set_config('request.jwt.claims','{"sub":"bbbbbb99-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.lottery_lock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','99c01010-0000-0000-0000-000000000001'))$$,
  'P0001','kura_bulunamadi','Y5-4 kampus B5: K BASKA OKULUN (C99) kurasini lock edemez (kura_bulunamadi)');                     -- 45
select throws_ok(
  $$select public.lottery_unlock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','99c01010-0000-0000-0000-000000000001',
      'unlock_reason_code','veri_duzeltme'))$$,
  'P0001','kura_bulunamadi','Y5-4 kampus B5: K BASKA OKULUN (C99) kurasini unlock edemez (kura_bulunamadi)');                   -- 46
select throws_ok(
  format($$select public.lottery_reschedule(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','99c01010-0000-0000-0000-000000000001',
      'ceremony_at',%L,'reschedule_reason_code','teknik_ariza'))$$, (now()+interval '30 days')::text),
  'P0001','kura_bulunamadi','Y5-4 kampus B5: K BASKA OKULUN (C99) kurasini reschedule edemez (kura_bulunamadi)');               -- 47

-- Y5-4b: teacher T yetenek negatifleri (48, 49, 50) teacher üyeliğiyle birlikte kalktı (rol dışı üyelik yalnız
-- 147 duman dosyasında).
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM E — unlock + E6 yeniden-kilit koruması.
-- ════════════════════════════════════════════════════════════════════

reset role;
-- withdrawn_after_lock simulasyonu (S5.7 henuz yazilmadi — dogrudan bayrak).
update applications set withdrawn_after_lock = true where id = '99401010-0000-0000-0000-000000030005';

-- B3: unlocked olayinin previous{} alanlarini UNLOCK'TAN ONCEKI GERCEK
-- degerlerle karsilastirmak icin burada yakalanir.
create temporary table t99b_pre_unlock as
select l.rules_hash, l.seed_hash, l.beacon_round, l.lock_no,
  (select ls.payload_hash from lottery_snapshots ls where ls.lottery_id = l.id and ls.lock_no = l.lock_no) as payload_hash
from lotteries l where l.id = (select id from t99b_lot where name='main');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table t99b_unlock (name text primary key, result jsonb);
insert into t99b_unlock values ('u1', (
  select public.lottery_unlock(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='main'),
    'unlock_reason_code','veri_duzeltme','unlock_note','pgTAP test unlock'))
));

select is((select result->>'unlock_count' from t99b_unlock where name='u1'), '1', 'main unlock1: unlock_count=1');             -- 51
select is((select status from lotteries where id=(select id from t99b_lot where name='main')), 'draft',
  'main unlock1: status=draft');                                                                                                -- 52
select is(
  (select seed_hash is null and rules_hash is null and beacon_round is null and locked_at is null
    from lotteries where id=(select id from t99b_lot where name='main')),
  true, 'main unlock1: seed_hash/rules_hash/beacon_round/locked_at NULL');                                                     -- 53

reset role;
select is(
  (select count(*)::int from lottery_secrets where lottery_id=(select id from t99b_lot where name='main')),
  0, 'main unlock1: lottery_secrets SILINDI');                                                                                  -- 54
select is(
  (select count(*)::int from lottery_entries where lottery_id=(select id from t99b_lot where name='main')),
  5, 'main unlock1: lottery_entries KORUNDU (5)');                                                                              -- 55
select is(
  (select count(*)::int from lottery_snapshots where lottery_id=(select id from t99b_lot where name='main')),
  1, 'main unlock1: lottery_snapshots KORUNDU (tarihce, hala 1 satir)');                                                       -- 56
select is(
  (select status from applications where id='99401010-0000-0000-0000-000000030005'),
  'withdrawn', 'main unlock1: withdrawn_after_lock adayi status=withdrawn oldu');                                              -- 57
select is(
  (select withdrawn_after_lock from applications where id='99401010-0000-0000-0000-000000030005'),
  false, 'main unlock1: withdrawn_after_lock bayragi sifirlandi');                                                              -- 58

-- B3 (duzeltme turu 1, kontrolor karari): unlocked olayi TAM ALAN-BAZLI
-- (previous'un 5 alani + reason_code + unlock_count) — t99b_pre_unlock'taki
-- UNLOCK-ONCESI gercek degerlerle birebir.
select is(
  (select payload from lottery_events
    where lottery_id=(select id from t99b_lot where name='main') and kind='unlocked') =
  (select jsonb_build_object(
      'reason_code', 'veri_duzeltme', 'unlock_count', 1,
      'previous', jsonb_build_object(
        'rules_hash', rules_hash, 'payload_hash', payload_hash,
        'seed_hash', seed_hash, 'beacon_round', beacon_round, 'lock_no', lock_no))
   from t99b_pre_unlock),
  true, 'main unlock1 (B3): unlocked olayi {reason_code,unlock_count,previous{rules_hash,payload_hash,seed_hash,beacon_round,lock_no}} ALAN-BAZLI dogru'); -- 59

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Yeni basvuru (M6) eklenir — max+1 numaralama testi.
reset role;
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, location_id, gender)
values ('99401010-0000-0000-0000-000000030006','99101010-1010-1010-1010-101010101011','2077-2078','M99','Alti','2072-11-30','VeliM6','05559926',(select id from t99b_loc where name='merkez'),'male');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t99b_lock values ('lock2', (
  select public.lottery_lock(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='main')))
));
select is((select result->>'lock_no' from t99b_lock where name='lock2'), '2', 'main lock2: lock_no=2');                        -- 60
select is((select result->>'entry_count' from t99b_lock where name='lock2'), '5', 'main lock2: entry_count=5 (M5 cikti, M6 girdi)'); -- 61

select is(
  (select count(*)::int from lottery_entries where lottery_id=(select id from t99b_lot where name='main')
    and application_id='99401010-0000-0000-0000-000000030005'),
  0, 'main lock2 (E6): M5''in entries satiri SILINDI');                                                                        -- 62
select is(
  (select count(*)::int from lottery_snapshots where lottery_id=(select id from t99b_lot where name='main')),
  2, 'main lock2: lottery_snapshots artik 2 satir (tarihce — lock_no 1 VE 2)');                                                -- 63

reset role;
-- E6: M1-M4'un candidate_no/nonce/access_code lock1'deki İLE (identity-join)
-- TAM AYNI KALDI — t99b_e6_before, lock1'DEN, unlock/relock'tan ÖNCE yakalanmıştı.
select is(
  (select count(*)::int from t99b_e6_before b
    join lottery_entries e on e.application_id = b.application_id
      and e.lottery_id = (select id from t99b_lot where name='main')
    join lottery_entry_secrets s on s.entry_id = e.id
    where e.candidate_no = b.candidate_no and s.nonce = b.nonce and s.access_code = b.access_code),
  4, 'main lock2 (E6): M1-M4 candidate_no/nonce/access_code lock1 İLE TAMAMEN AYNI (identity-join)');                          -- 64

-- M6 candidate_no'su, KALAN dort adayin en yuksek numarasindan BUYUK.
select is(
  (select e6.candidate_no > (
      select max(candidate_no) from lottery_entries
      where lottery_id=(select id from t99b_lot where name='main')
        and application_id in ('99401010-0000-0000-0000-000000030001','99401010-0000-0000-0000-000000030002',
                                '99401010-0000-0000-0000-000000030003','99401010-0000-0000-0000-000000030004')
    )
    from lottery_entries e6 where e6.lottery_id=(select id from t99b_lot where name='main')
      and e6.application_id='99401010-0000-0000-0000-000000030006'),
  true, 'main lock2 (E6): M6 (yeni) candidate_no > kalan dort adayin en yuksegi (max+1 numaralama)');                          -- 65

select is(
  (select array_agg(kind order by seq) from lottery_events where lottery_id=(select id from t99b_lot where name='main')),
  array['locked','beacon_pinned','unlocked','locked','beacon_pinned'],
  'main lock2: olaylar zinciri [locked,beacon_pinned,unlocked,locked,beacon_pinned]');                                          -- 66

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM F — reschedule (aralik kapisi + round yeniden + stage reset).
-- ════════════════════════════════════════════════════════════════════

-- B3: rescheduled olayinin ALAN-BAZLI karsilastirmasi icin ONCEKI
-- ceremony_at/round + YENI (sabit) ceremony_at burada yakalanir.
create temporary table t99b_pre_resched as
select ceremony_at as old_ceremony_at, beacon_round as old_round,
  (now() + interval '45 days') as new_ceremony_at
from lotteries where id=(select id from t99b_lot where name='main');

create temporary table t99b_resched (name text primary key, result jsonb);
insert into t99b_resched values ('r1', (
  select public.lottery_reschedule(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'lottery_id', (select id from t99b_lot where name='main'),
    'ceremony_at', (select new_ceremony_at::text from t99b_pre_resched),
    'reschedule_reason_code','teknik_ariza','reschedule_note','pgTAP test resched'))
));

select is(
  (select beacon_round = floor((extract(epoch from ceremony_at) - 1692803367) / 3)::bigint + 1
    from lotteries where id=(select id from t99b_lot where name='main')),
  true, 'main reschedule: beacon_round YENIDEN hesaplandi, formule uyuyor');                                                    -- 67
select is(
  (select ceremony_stage from lotteries where id=(select id from t99b_lot where name='main')),
  'bekliyor', 'main reschedule: ceremony_stage=bekliyor (reset)');                                                              -- 68
select is(
  (select status from lotteries where id=(select id from t99b_lot where name='main')),
  'locked', 'main reschedule: status HALA locked (entries/tohum/hash DEGISMEZ)');                                              -- 69
-- B3 (duzeltme turu 1, kontrolor karari): rescheduled olayi TAM ALAN-BAZLI
-- (old/new ceremony_at + old/new round + reason_code).
select is(
  (select payload from lottery_events
    where lottery_id=(select id from t99b_lot where name='main') and kind='rescheduled') =
  (select jsonb_build_object(
      'old_ceremony_at', old_ceremony_at, 'new_ceremony_at', new_ceremony_at,
      'old_round', old_round,
      'new_round', floor((extract(epoch from new_ceremony_at) - 1692803367) / 3)::bigint + 1,
      'reason_code', 'teknik_ariza')
   from t99b_pre_resched),
  true, 'main reschedule (B3): rescheduled olayi {old/new ceremony_at, old/new round, reason_code} ALAN-BAZLI dogru');         -- 70

select throws_ok(
  format($$select public.lottery_reschedule(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s',
      'ceremony_at',(now()+interval '5 minutes')::text,'reschedule_reason_code','teknik_ariza'))$$,
    (select id::text from t99b_lot where name='main')),
  'P0001','erteleme_araligi','main reschedule: 10 dk esigi altinda -> erteleme_araligi');                                      -- 71

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM G — set_stage matrisi (service_role; failed; ileri/YENIDEN-DENEME/
-- geri/cekildi reddi — düzeltme turu 1, B1 kontrolör kararı: beacon_
-- bekleniyor→baslatildi ve salon_girisi→baslatildi RETRY geçişleri).
-- ════════════════════════════════════════════════════════════════════

reset role;

select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','baslatildi'))->>'ceremony_stage'),
  'baslatildi', 'set_stage: bekliyor -> baslatildi');                                                                           -- 72

select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','beacon_bekleniyor'))->>'ceremony_stage'),
  'beacon_bekleniyor', 'set_stage: baslatildi -> beacon_bekleniyor');                                                          -- 73

-- B1 RETRY #1: beacon_bekleniyor -> baslatildi (relay'ler basarisiz oldu,
-- personel "Toreni Baslat"i yeniden dener - tam unlock/relock DONGUSU
-- OLMADAN).
select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','baslatildi'))->>'ceremony_stage'),
  'baslatildi', 'set_stage (B1 RETRY): beacon_bekleniyor -> baslatildi');                                                       -- 74

-- Düzeltme turu 3 (madde 1, kontrolör kararı): set_stage İDEMPOTENT —
-- hedef=mevcut evre (baslatildi->baslatildi) matrise HIC girmeden no-op
-- basaridir (draw beklenmeyen hatayla dusup evre baslatildi'da takili
-- kalinca, AYNI set_stage('baslatildi') cagrisini yeniden gondermek artik
-- gecersiz_durum FIRLATMAZ).
select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','baslatildi'))->>'ceremony_stage'),
  'baslatildi', 'set_stage (madde 1, IDEMPOTENT): baslatildi -> baslatildi no-op BASARI (gecersiz_durum FIRLAMAZ)');       -- 75

-- Idempotent dalda BILE `failed` bayragi BAGIMSIZ islenir (no-op sadece
-- evre GUNCELLEMESINI atlar, failed'i degil).
select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','baslatildi', 'failed', true))->>'ceremony_stage'),
  'baslatildi', 'set_stage (madde 1, IDEMPOTENT+failed): baslatildi -> baslatildi no-op, evre DEGISMEDI');                -- 76
select is(
  (select draw_failed_at is not null from lotteries where id=(select id from t99b_lot where name='main')),
  true, 'set_stage (madde 1, IDEMPOTENT+failed): no-op DALINDA BILE draw_failed_at yazildi');                             -- 77

select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','salon_girisi'))->>'ceremony_stage'),
  'salon_girisi', 'set_stage: baslatildi -> salon_girisi (dogrudan, beacon_bekleniyor atlanabilir)');                          -- 78

-- B1 RETRY #2: salon_girisi -> baslatildi.
select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','baslatildi'))->>'ceremony_stage'),
  'baslatildi', 'set_stage (B1 RETRY): salon_girisi -> baslatildi');                                                            -- 79

select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'stage','salon_girisi'))->>'ceremony_stage'),
  'salon_girisi', 'set_stage: baslatildi -> salon_girisi (ikinci kez, failed testi icin)');                                    -- 80

select is(
  (select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id', (select id from t99b_lot where name='main'), 'failed', true))->>'failed'),
  'true', 'set_stage: failed=true');                                                                                            -- 81
select is(
  (select draw_failed_at is not null from lotteries where id=(select id from t99b_lot where name='main')),
  true, 'set_stage: draw_failed_at yazildi');                                                                                   -- 82
select is(
  (select ceremony_stage from lotteries where id=(select id from t99b_lot where name='main')),
  'salon_girisi', 'set_stage: failed=true evreyi DEGISTIRMEDI');                                                               -- 83

-- Geri yonlu (RETRY MATRISININ DISINDA) hala reddedilir: salon_girisi -> bekliyor.
select throws_ok(
  format($$select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id','%s','stage','bekliyor'))$$,
    (select id::text from t99b_lot where name='main')),
  'P0001','gecersiz_durum','set_stage: salon_girisi -> bekliyor (GERCEK geri) -> gecersiz_durum');                             -- 84

select throws_ok(
  format($$select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','actor_id','aaaaaa99-0000-0000-0000-000000000001',
      'lottery_id','%s','stage','cekildi'))$$,
    (select id::text from t99b_lot where name='main')),
  'P0001','gecersiz_girdi','set_stage: cekildi RPC''ye YASAK (yalniz lottery_draw yazar) -> gecersiz_girdi');                  -- 85

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM H — toren_saati_gecti (ayri kucuk kura: kilitle, saati GECMISE
-- al, unlock -> reddedilir).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='toren')));
select is((select status from lotteries where id=(select id from t99b_lot where name='toren')), 'locked',
  'toren: kilit basarili (status=locked)');                                                                                    -- 86

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id=(select id from t99b_lot where name='toren');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.lottery_unlock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s',
      'unlock_reason_code','veri_duzeltme'))$$,
    (select id::text from t99b_lot where name='toren')),
  'P0001','toren_saati_gecti','toren: now()>=ceremony_at iken unlock -> toren_saati_gecti');                                   -- 87

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM K — B2 (tier düzeltmesi) + B6 (payload ayırt edici yollar) +
-- Gözlem(ii) (gender normalizasyonu). Kendi izole fikstürü (period
-- 2081-2082, 7 başvuru): P1 doğrudan (sibling BAYRAKSIZ), P2 havuz+
-- sibling (P1 İLE AYNI aile grubu, draw_together) — B2'nin ayırt ettiği
-- çift; P3/P6 arası class_request (B6 requests); P5 preferred_class_ids
-- (B6 pref_classes kesişimi); P3 (B6 name/se commitment + initials);
-- P7 BİLİNMEYEN gender (Gözlem ii, doğrudan INSERT — RPC'yi atlar).
-- ════════════════════════════════════════════════════════════════════

reset role;
insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('99301010-0000-0000-0000-000000000010','99101010-1010-1010-1010-101010101011','P99 cP1','2081-2082',10,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000011','99101010-1010-1010-1010-101010101011','P99 cP2','2081-2082',10,(select id from t99b_loc where name='merkez'));

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position, position_reason_code, preferred_class_ids
) values
  ('99401010-0000-0000-0000-000000050001','99101010-1010-1010-1010-101010101011','2081-2082','P99','Bir','2076-09-15','VeliP1','05559951',(select id from t99b_loc where name='merkez'),'male','dogrudan','sehit_gazi','{}'),
  ('99401010-0000-0000-0000-000000050002','99101010-1010-1010-1010-101010101011','2081-2082','P99','Iki','2076-08-15','VeliP1','05559951',(select id from t99b_loc where name='merkez'),'female','havuz',null,'{}'),
  ('99401010-0000-0000-0000-000000050003','99101010-1010-1010-1010-101010101011','2081-2082','P99','Uc','2077-07-15','VeliP3','05559953',(select id from t99b_loc where name='merkez'),'male','havuz',null,'{}'),
  ('99401010-0000-0000-0000-000000050004','99101010-1010-1010-1010-101010101011','2081-2082','P99','Dort','2077-02-15','VeliP4','05559954',(select id from t99b_loc where name='merkez'),'female','havuz',null,'{}'),
  ('99401010-0000-0000-0000-000000050005','99101010-1010-1010-1010-101010101011','2081-2082','P99','Bes','2077-12-15','VeliP5','05559955',(select id from t99b_loc where name='merkez'),'unspecified','havuz',null, array['99301010-0000-0000-0000-000000000010']::uuid[]),
  ('99401010-0000-0000-0000-000000050006','99101010-1010-1010-1010-101010101011','2081-2082','P99','Alti','2076-04-15','VeliP6','05559956',(select id from t99b_loc where name='merkez'),'male','havuz',null,'{}'),
  -- Gözlem(ii): DB seviyesinde CHECK YOK (yalnız save_application RPC'si
  -- reddeder) — dogrudan INSERT'le "bilinmeyen deger" simüle edilir.
  ('99401010-0000-0000-0000-000000050007','99101010-1010-1010-1010-101010101011','2081-2082','P99','Yedi','2075-11-15','VeliP7','05559957',(select id from t99b_loc where name='merkez'),'diger_bilinmeyen','havuz',null,'{}'),
  -- Düzeltme turu 2 (madde 6, kontrolör kararı): initials'in TÜRKÇE dalı —
  -- ad noktasız 'ı' ile, soyad noktalı 'İ' ile başlar.
  ('99401010-0000-0000-0000-000000050008','99101010-1010-1010-1010-101010101011','2081-2082','ırmak','İnce','2078-05-15','VeliP8','05559958',(select id from t99b_loc where name='merkez'),'female','havuz',null,'{}');

update applications set priority_flags = '{"sibling":true}' where id in
  ('99401010-0000-0000-0000-000000050002');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table t99b_fg (name text primary key, id uuid);
insert into t99b_fg values ('p', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011','action','create',
    'application_id','99401010-0000-0000-0000-000000050001','draw_together',true,'class_preference','farketmez'))
));
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','join',
  'application_id','99401010-0000-0000-0000-000000050002','family_group_id',(select id from t99b_fg where name='p')));

select public.save_class_request(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','upsert',
  'application_id','99401010-0000-0000-0000-000000050003',
  'other_application_id','99401010-0000-0000-0000-000000050006','kind','ayni'));

insert into t99b_lot values ('payload_disc', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','Payload Disc','period','2081-2082','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2081-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','tek_p','label','Tek','min_months',0,'max_months',120,
          'quota',8,'reserve_count',1,'class_ids', jsonb_build_array(
            '99301010-0000-0000-0000-000000000010','99301010-0000-0000-0000-000000000011'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20)))
));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='payload_disc')));

select is(
  (select status from lotteries where id=(select id from t99b_lot where name='payload_disc')),
  'locked', 'payload_disc: kilit basarili (8 aday, tek grup)');                                                                -- 88

-- B2: P2 (havuz+sibling, P1-dogrudan İLE AYNI aile) tier=1 (kendi bayragina
-- gore, dogrudan kardesin bayraksizligindan ETKILENMEZ); P1 (dogrudan)
-- sabit "rest" (total_priority_tiers+1 = 2) tasir (motor OKUMAZ).
select is(
  (select tier_index from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc')
    and application_id='99401010-0000-0000-0000-000000050002'),
  1, 'payload_disc (B2): havuz kardes P2 tier_index=1 (dogrudan kardesin bayraksizligi ETKILEMEDI)');                          -- 89
select is(
  (select tier_index from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc')
    and application_id='99401010-0000-0000-0000-000000050001'),
  2, 'payload_disc (B2): dogrudan P1 sabit rest tier_index=2 tasir (motor okumaz)');                                            -- 90

-- B6: pref_classes kesişimi — P5, grubun class_ids ile (cP1,cP2)
-- kesisiminde YALNIZ cP1'i tercih etmisti.
select is(
  (select preferred_class_ids from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc')
    and application_id='99401010-0000-0000-0000-000000050005'),
  array['99301010-0000-0000-0000-000000000010']::uuid[],
  'payload_disc (B6): P5 preferred_class_ids kesisimi [cP1] (cP2 tercih EDILMEMISTI)');                                        -- 91

-- B6: requests — P3<->P6 ayni talebi payload.requests'e candidate_no
-- eslesmesiyle GECTI (uygulama_id sirasi P3<P6 oldugundan no=P3, other_no=P6).
select is(
  (select ls.payload->'requests' from lottery_snapshots ls
    where ls.lottery_id=(select id from t99b_lot where name='payload_disc') and ls.lock_no=1) =
  jsonb_build_array(jsonb_build_object(
    'no', (select candidate_no from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc') and application_id='99401010-0000-0000-0000-000000050003'),
    'other_no', (select candidate_no from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc') and application_id='99401010-0000-0000-0000-000000050006'),
    'kind', 'ayni')),
  true, 'payload_disc (B6): payload.requests tek eleman, no/other_no/kind BIREBIR');                                           -- 92

reset role;
-- B6: age_bucket — grup medyanina gore TUM adaylarin (7) bucket'i,
-- BAGIMSIZ (kendi kendini test etmeyen) bir medyan hesabiyla dogrulanir.
select is(
  (select bool_and(e.age_bucket = case when e.age_months > med.median_val then 'buyuk' else 'kucuk' end)
   from lottery_entries e,
     lateral (
       select e2.age_months as median_val
       from lottery_entries e2
       where e2.lottery_id = e.lottery_id and e2.age_group_key = e.age_group_key
       order by e2.age_months asc, e2.candidate_no asc
       offset (
         (select (count(*) - 1) / 2 from lottery_entries e3
           where e3.lottery_id = e.lottery_id and e3.age_group_key = e.age_group_key)
       ) limit 1
     ) med
   where e.lottery_id = (select id from t99b_lot where name='payload_disc')),
  true, 'payload_disc (B6): TUM adaylarin age_bucket''u BAGIMSIZ medyan hesabiyla TUTARLI');                                   -- 93

-- B6: name_commitment/se_commitment — P3'un nonce'undan §5.0 formuluyle
-- BAGIMSIZ YENIDEN HESAP, saklanan degerle ES.
select is(
  (select e.name_commitment = encode(digest(
      convert_to(s.nonce,'UTF8') || convert_to('|','UTF8') || convert_to(a.child_first_name,'UTF8') ||
      convert_to('|','UTF8') || convert_to(a.child_last_name,'UTF8') || convert_to('|','UTF8') ||
      convert_to(to_char(a.birth_date,'YYYY-MM-DD'),'UTF8'), 'sha256'), 'hex')
    and e.se_commitment = encode(digest(
      convert_to(s.nonce,'UTF8') || convert_to('|se=','UTF8') ||
      convert_to(case when a.special_education then '1' else '0' end, 'UTF8'), 'sha256'), 'hex')
   from lottery_entries e
   join lottery_entry_secrets s on s.entry_id = e.id
   join applications a on a.id = e.application_id
   where e.lottery_id = (select id from t99b_lot where name='payload_disc')
     and e.application_id = '99401010-0000-0000-0000-000000050003'),
  true, 'payload_disc (B6): P3 name_commitment/se_commitment formuluyle BAGIMSIZ yeniden-hesapla ES');                          -- 94

-- B6: initials — genel durum (ad+soyad ilk-grafemleri, buyuk harf + nokta).
select is(
  (select e.initials = upper(left(a.child_first_name, 1)) || '.' || upper(left(a.child_last_name, 1)) || '.'
   from lottery_entries e join applications a on a.id = e.application_id
   where e.lottery_id = (select id from t99b_lot where name='payload_disc')
     and e.application_id = '99401010-0000-0000-0000-000000050003'),
  true, 'payload_disc (B6): P3 initials = ad+soyad buyuk-harf ilk-grafemleri + nokta');                                        -- 95

-- Düzeltme turu 2 (madde 6, kontrolör kararı): initials TÜRKÇE dalı — P8
-- ad='ırmak' (noktasız ı -> I), soyad='İnce' (zaten noktalı İ, upper()
-- degistirmez) -> 'I.İ.'.
select is(
  (select e.initials from lottery_entries e
   where e.lottery_id = (select id from t99b_lot where name='payload_disc')
     and e.application_id = '99401010-0000-0000-0000-000000050008'),
  'I.İ.', 'payload_disc (madde 6): P8 (ırmak İnce) initials = I.İ. (TR buyuk harf, noktasiz/noktali ayrimi)');                  -- 96

-- B6: gender harfi — P2 (female) kanonik metnin entry= satirinda 8.
-- alanda (gender kodu) f tasir.
select is(
  (select split_part(line, '|', 8)
   from lottery_snapshots ls,
     lateral unnest(string_to_array(public.g41_payload_text(ls.payload), E'\n')) as line
   where ls.lottery_id = (select id from t99b_lot where name='payload_disc') and ls.lock_no = 1
     and line like 'entry=' || (select candidate_no from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc') and application_id='99401010-0000-0000-0000-000000050002') || '|%'),
  'f', 'payload_disc (B6): P2 (female) kanonik metinde gender kodu f');                                                        -- 97

-- Gözlem(ii): P7'nin bilinmeyen gender degeri payload'da unspecified'a
-- normalize edildi.
select is(
  (select gender from lottery_entries where lottery_id=(select id from t99b_lot where name='payload_disc')
    and application_id='99401010-0000-0000-0000-000000050007'),
  'unspecified', 'payload_disc (Gözlem ii): P7 bilinmeyen gender -> unspecified''a normalize edildi');                         -- 98

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I — lokasyon süzgeci kanıtı (events/unmet/placement — kontrolör
-- kararı e): Y5-4'ten beri K da (okulun BÜTÜN kampüsleri) Merkez'deki main
-- kurasının satırlarını ÜÇ TABLODA görür; O aynı satırları GÖRÜR (count>0,
-- fikstürün gerçekten var olduğunun kanıtı).
-- ════════════════════════════════════════════════════════════════════

reset role;
insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, kind) values
  ('99101010-1010-1010-1010-101010101011', (select id from t99b_lot where name='main'), 'tek_m', 1, 'ayni');
insert into lottery_placement_events (organization_id, lottery_id, kind, application_id, created_by) values
  ('99101010-1010-1010-1010-101010101011', (select id from t99b_lot where name='main'), 'vacated',
   '99401010-0000-0000-0000-000000030001', 'aaaaaa99-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb99-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- Y5-4: K okulun BÜTÜN kampüslerini görür — üç tabloda main'in satırlarını
-- GÖRÜR. Sayılar: olaylar 6 (main'in buraya dek kilit / aç / ertele / aşama
-- zincirinin olayları, ölçüldü), unmet 1 ve placement 1 (yukarıdaki fikstür).
select is(
  (select count(*)::int from lottery_events where lottery_id=(select id from t99b_lot where name='main')),
  6, 'Y5-4 kampus: K main (Merkez) lottery_events''i GORUR (6)');                                                              -- 99
select is(
  (select count(*)::int from lottery_unmet_requests where lottery_id=(select id from t99b_lot where name='main')),
  1, 'Y5-4 kampus: K main (Merkez) lottery_unmet_requests''i GORUR (1)');                                                      -- 100
select is(
  (select count(*)::int from lottery_placement_events where lottery_id=(select id from t99b_lot where name='main')),
  1, 'Y5-4 kampus: K main (Merkez) lottery_placement_events''i GORUR (1)');                                                    -- 101

select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);
select ok(
  (select count(*)::int from lottery_events where lottery_id=(select id from t99b_lot where name='main')) > 0,
  'lokasyon sizgeci (pozitif kontrol): owner O ayni satirlari GORUR (fikstur gercekten var)');                                 -- 102
select ok(
  (select count(*)::int from lottery_unmet_requests where lottery_id=(select id from t99b_lot where name='main')) > 0,
  'lokasyon sizgeci (pozitif kontrol): owner O unmet_requests''i GORUR');                                                       -- 103
select ok(
  (select count(*)::int from lottery_placement_events where lottery_id=(select id from t99b_lot where name='main')) > 0,
  'lokasyon sizgeci (pozitif kontrol): owner O placement_events''i GORUR');                                                     -- 104

reset role;

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM J — ACL negatifleri.
-- ════════════════════════════════════════════════════════════════════

set local role anon;
select throws_ok(
  $$select public.lottery_validate(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function lottery_validate',
  'anon rolune lottery_validate icin EXECUTE yok');                                                                            -- 105
select throws_ok(
  $$select public.lottery_lock(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function lottery_lock',
  'anon rolune lottery_lock icin EXECUTE yok');                                                                                -- 106
select throws_ok(
  $$select public.lottery_unlock(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function lottery_unlock',
  'anon rolune lottery_unlock icin EXECUTE yok');                                                                              -- 107
select throws_ok(
  $$select public.lottery_reschedule(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function lottery_reschedule',
  'anon rolune lottery_reschedule icin EXECUTE yok');                                                                          -- 108
select throws_ok(
  $$select public.lottery_set_stage(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function lottery_set_stage',
  'anon rolune lottery_set_stage icin EXECUTE yok');                                                                           -- 109
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.lottery_set_stage(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function lottery_set_stage',
  'authenticated rolune de lottery_set_stage icin EXECUTE yok (YALNIZ service_role)');                                         -- 110
reset role;

select function_privs_are('public','lottery_validate', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune lottery_validate icin EXECUTE VAR');                                                                    -- 111
select function_privs_are('public','lottery_lock', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune lottery_lock icin EXECUTE VAR');                                                                        -- 112
select function_privs_are('public','lottery_unlock', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune lottery_unlock icin EXECUTE VAR');                                                                      -- 113
select function_privs_are('public','lottery_reschedule', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune lottery_reschedule icin EXECUTE VAR');                                                                  -- 114

-- Gözlem(i) (düzeltme turu 1, kontrolör kararı): validate/lock/unlock/
-- reschedule'dan service_role grant'i KALDIRILDI (spec §4.6 tablosu:
-- yalnız authenticated) — service_role'un dört RPC'de de EXECUTE'u
-- OLMAMALI (yalnız lottery_draw/lottery_set_stage service_role'e özgü).
select function_privs_are('public','lottery_validate', array['jsonb'], 'service_role', array[]::text[],
  'service_role rolune lottery_validate icin HICBIR izin YOK (Gözlem i)');                                                      -- 115
select function_privs_are('public','lottery_lock', array['jsonb'], 'service_role', array[]::text[],
  'service_role rolune lottery_lock icin HICBIR izin YOK (Gözlem i)');                                                          -- 116
select function_privs_are('public','lottery_unlock', array['jsonb'], 'service_role', array[]::text[],
  'service_role rolune lottery_unlock icin HICBIR izin YOK (Gözlem i)');                                                        -- 117
select function_privs_are('public','lottery_reschedule', array['jsonb'], 'service_role', array[]::text[],
  'service_role rolune lottery_reschedule icin HICBIR izin YOK (Gözlem i)');                                                    -- 118

select function_privs_are('public','lottery_set_stage', array['jsonb'], 'service_role', array['EXECUTE']::text[],
  'service_role rolune lottery_set_stage icin EXECUTE VAR');                                                                    -- 119
select function_privs_are('public','lottery_set_stage', array['jsonb'], 'authenticated', array[]::text[],
  'authenticated rolune lottery_set_stage icin HICBIR izin YOK');                                                              -- 120

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM L — B13+B14 (düzeltme turu 1, kontrolör kararı): beş "test-dışı"
-- kod (grup_sirasi_yas_azalan_degil, sinif_birden_cok_grupta, aile_donem_
-- farkli, aile_ayni_sinif_sigmaz, aile_ayni_gruplar_arasi) + durum makinesi
-- negatifleri (locked'da lock, approved'da lock, v1 reddi, draft'ta
-- unlock/reschedule) + kilit_dogrulama detail JSON'ının GERCEKTEN
-- cozumlenmesi (throws_ok yalnız SQLSTATE+MESAJ dogrular, detail'i OKUMAZ).
-- ════════════════════════════════════════════════════════════════════

reset role;

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('99301010-0000-0000-0000-000000000012','99101010-1010-1010-1010-101010101011','L99 cL1','2091-2092',10,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000013','99101010-1010-1010-1010-101010101011','L99 cL2','2091-2092',10,(select id from t99b_loc where name='merkez')),
  ('99301010-0000-0000-0000-000000000014','99101010-1010-1010-1010-101010101011','L99 cL3','2091-2092',1,(select id from t99b_loc where name='merkez'));

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, lottery_position
) values
  ('99401010-0000-0000-0000-000000060001','99101010-1010-1010-1010-101010101011','2091-2092','L99','Bir','2086-09-15','VeliL1','05559961',(select id from t99b_loc where name='merkez'),'havuz'),
  ('99401010-0000-0000-0000-000000060002','99101010-1010-1010-1010-101010101011','2091-2092','L99','Iki','2086-08-15','VeliL2','05559962',(select id from t99b_loc where name='merkez'),'havuz'),
  ('99401010-0000-0000-0000-000000060003','99101010-1010-1010-1010-101010101011','2091-2092','L99','Uc','2087-07-15','VeliL3','05559963',(select id from t99b_loc where name='merkez'),'havuz'),
  ('99401010-0000-0000-0000-000000060004','99101010-1010-1010-1010-101010101011','2091-2092','L99','Dort','2089-03-15','VeliL4','05559964',(select id from t99b_loc where name='merkez'),'havuz'),
  ('99401010-0000-0000-0000-000000060005','99101010-1010-1010-1010-101010101011','2091-2092','L99','Bes','2089-02-15','VeliL5','05559965',(select id from t99b_loc where name='merkez'),'havuz'),
  ('99401010-0000-0000-0000-000000060006','99101010-1010-1010-1010-101010101011','2091-2092','L99','Alti','2086-07-15','VeliL6','05559966',(select id from t99b_loc where name='merkez'),'havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- FG1: L4+L5 (ikisi de g3 — cL3 kapasitesi 1, aile buyuklugu 2 > effective_cap) -> aile_ayni_sinif_sigmaz.
create temporary table t99b_fgl (name text primary key, id uuid);
insert into t99b_fgl values ('fg1', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011','action','create',
    'application_id','99401010-0000-0000-0000-000000060004','draw_together',true,'class_preference','ayni'))
));
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','join',
  'application_id','99401010-0000-0000-0000-000000060005','family_group_id',(select id from t99b_fgl where name='fg1')));

-- FG2: L3(g2)+L6(g1) — FARKLI gruplar, class_preference='ayni' -> aile_ayni_gruplar_arasi.
insert into t99b_fgl values ('fg2', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011','action','create',
    'application_id','99401010-0000-0000-0000-000000060003','draw_together',true,'class_preference','ayni'))
));
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','join',
  'application_id','99401010-0000-0000-0000-000000060006','family_group_id',(select id from t99b_fgl where name='fg2')));

-- FG3: L1+L2 (ikisi de g1) — SONRA period'u BOZULACAK -> aile_donem_farkli.
insert into t99b_fgl values ('fg3', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011','action','create',
    'application_id','99401010-0000-0000-0000-000000060001','draw_together',true,'class_preference','farketmez'))
));
select public.save_family_group(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011','action','join',
  'application_id','99401010-0000-0000-0000-000000060002','family_group_id',(select id from t99b_fgl where name='fg3')));

insert into t99b_lot values ('l99', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','L99','period','2091-2092','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2091-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','g1','label','G1','min_months',57,'max_months',71,
          'quota',5,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000012')),
        jsonb_build_object('key','g2','label','G2','min_months',45,'max_months',56,
          'quota',5,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000013')),
        jsonb_build_object('key','g3','label','G3','min_months',24,'max_months',44,
          'quota',5,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000014'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20)))
));

reset role;
-- Temiz criteria'nın "kirletilmemis" hali, ileriki iki bozma senaryosu icin
-- BAGIMSIZ olarak buradan tekrar tekrar baslanir.
create temporary table t99b_clean_criteria as
select criteria from lotteries where id=(select id from t99b_lot where name='l99');

-- B13: FG1 -> aile_ayni_sinif_sigmaz, FG2 -> aile_ayni_gruplar_arasi (TEK
-- validate cagrisinda ikisi BIRDEN).
select is(
  exists (
    select 1 from jsonb_array_elements(
      (public.lottery_validate(jsonb_build_object(
        'organization_id','99101010-1010-1010-1010-101010101011',
        'lottery_id',(select id from t99b_lot where name='l99')))->'hatalar')) h
    where h->>'code' = 'aile_ayni_sinif_sigmaz'),
  true, 'l99 (B13): hata aile_ayni_sinif_sigmaz (FG1, cL3 kapasitesi=1 < aile buyuklugu=2)');                                  -- 121

select is(
  exists (
    select 1 from jsonb_array_elements(
      (public.lottery_validate(jsonb_build_object(
        'organization_id','99101010-1010-1010-1010-101010101011',
        'lottery_id',(select id from t99b_lot where name='l99')))->'uyarilar')) u
    where u->>'code' = 'aile_ayni_gruplar_arasi'),
  true, 'l99 (B13): uyari aile_ayni_gruplar_arasi (FG2, L3=g2 / L6=g1 FARKLI gruplar)');                                        -- 122

-- B13: aile_donem_farkli — FG3'un period'u SUPERUSER'la BOZULUR (save_
-- family_group'un normal join-zamani koruması AYNI şeyi RPC üzerinden
-- ENGELLERDI — bu yüzden GERÇEK bozulma dogrudan UPDATE'le simüle edilir).
update application_family_groups set period = '2099-2100' where id=(select id from t99b_fgl where name='fg3');
select is(
  exists (
    select 1 from jsonb_array_elements(
      (public.lottery_validate(jsonb_build_object(
        'organization_id','99101010-1010-1010-1010-101010101011',
        'lottery_id',(select id from t99b_lot where name='l99')))->'hatalar')) h
    where h->>'code' = 'aile_donem_farkli'),
  true, 'l99 (B13): hata aile_donem_farkli (FG3.period superuser''la bozuldu)');                                                -- 123

-- B13: grup_sirasi_yas_azalan_degil — g1/g2 array''da YER DEGISTIRIR (56
-- SONRA 71 gelir -> azalan degil). Klasik yollarla (save_lottery)
-- ULAŞILAMAZ (Task 7 zaten reddediyor) — kilit-zamani savunma katmanidir.
update lotteries set criteria = jsonb_set(
  (select criteria from t99b_clean_criteria),
  '{age_groups}',
  jsonb_build_array(
    (select criteria from t99b_clean_criteria)->'age_groups'->1,
    (select criteria from t99b_clean_criteria)->'age_groups'->0,
    (select criteria from t99b_clean_criteria)->'age_groups'->2
  )
) where id=(select id from t99b_lot where name='l99');

select is(
  exists (
    select 1 from jsonb_array_elements(
      (public.lottery_validate(jsonb_build_object(
        'organization_id','99101010-1010-1010-1010-101010101011',
        'lottery_id',(select id from t99b_lot where name='l99')))->'hatalar')) h
    where h->>'code' = 'grup_sirasi_yas_azalan_degil'),
  true, 'l99 (B13): hata grup_sirasi_yas_azalan_degil (criteria superuser''la g1/g2 yer degistirdi)');                          -- 124

-- B13: sinif_birden_cok_grupta — g2''nin class_ids''i g1''inkiyle (cL1)
-- AYNI yapilir. Klasik yollarla (save_lottery E14) ULAŞILAMAZ.
update lotteries set criteria = jsonb_set(
  (select criteria from t99b_clean_criteria),
  '{age_groups,1,class_ids}',
  jsonb_build_array('99301010-0000-0000-0000-000000000012')
) where id=(select id from t99b_lot where name='l99');

select is(
  exists (
    select 1 from jsonb_array_elements(
      (public.lottery_validate(jsonb_build_object(
        'organization_id','99101010-1010-1010-1010-101010101011',
        'lottery_id',(select id from t99b_lot where name='l99')))->'hatalar')) h
    where h->>'code' = 'sinif_birden_cok_grupta'),
  true, 'l99 (B13): hata sinif_birden_cok_grupta (criteria superuser''la g1/g2 AYNI sinifi paylasti)');                        -- 125

-- criteria TEMIZ haline geri donsun (asagidaki durum-makinesi testleri
-- BOZUK criteria uzerinde CALISMAMALI).
update lotteries set criteria = (select criteria from t99b_clean_criteria)
  where id=(select id from t99b_lot where name='l99');

-- B14: durum makinesi negatifleri.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- locked'da lock -> gecersiz_durum (main HALA locked).
select throws_ok(
  format($$select public.lottery_lock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s'))$$,
    (select id::text from t99b_lot where name='main')),
  'P0001','gecersiz_durum','B14: main (status=locked) uzerinde TEKRAR lottery_lock -> gecersiz_durum');                        -- 126

-- approved'da lock -> kura_onaylandi (broken_a superuser'la 'approved' YAPILIR
-- — v2 kurada draw/approve zinciri Görev 9''un kapsami, dogrudan status
-- yazimi TEK basina bu KAPININ testi icin yeterli/gerekli).
reset role;
update lotteries set status='approved' where id=(select id from t99b_lot where name='broken_a');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.lottery_lock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s'))$$,
    (select id::text from t99b_lot where name='broken_a')),
  'P0001','kura_onaylandi','B14: broken_a (status=approved, superuser) lottery_lock -> kura_onaylandi');                       -- 127

-- v1 reddi — dogrudan INSERT (v1-sekilli criteria, version anahtari YOK —
-- 98_g41_akis_a.sql''in L1-L4 fikstur kalibiyla AYNI).
reset role;
create temporary table t99b_v1 (name text primary key, id uuid);
with t99b_v1_ins as (
  insert into lotteries (organization_id, period, title, quota, reserve_count, criteria, status, created_by, location_id, ceremony_at)
  values ('99101010-1010-1010-1010-101010101011','2093-2094','V1 Kura',5,1,'{}'::jsonb,'draft',
    'aaaaaa99-0000-0000-0000-000000000001',(select id from t99b_loc where name='merkez'),now()+interval '30 days')
  returning id
)
insert into t99b_v1 (name, id) select 'v1', id from t99b_v1_ins;
grant select on t99b_v1 to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.lottery_lock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s'))$$,
    (select id::text from t99b_v1 where name='v1')),
  'P0001','gecersiz_durum','B14: v1 satir (criteria.version yok) lottery_lock -> gecersiz_durum');                              -- 128

-- draft'ta unlock/reschedule -> gecersiz_durum (broken_b HALA draft).
select throws_ok(
  format($$select public.lottery_unlock(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s',
      'unlock_reason_code','veri_duzeltme'))$$,
    (select id::text from t99b_lot where name='broken_b')),
  'P0001','gecersiz_durum','B14: broken_b (status=draft) lottery_unlock -> gecersiz_durum');                                   -- 129
select throws_ok(
  format($$select public.lottery_reschedule(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011','lottery_id','%s',
      'ceremony_at',(now()+interval '30 days')::text,'reschedule_reason_code','teknik_ariza'))$$,
    (select id::text from t99b_lot where name='broken_b')),
  'P0001','gecersiz_durum','B14: broken_b (status=draft) lottery_reschedule -> gecersiz_durum');                                -- 130

-- B14: kilit_dogrulama detail JSON''unun GERCEKTEN cozumlenmesi (throws_ok
-- yalniz SQLSTATE+MESAJ dogrular; burada GET STACKED DIAGNOSTICS ile
-- yakalanan detail metni GERCEK bir jsonb dizisine parse edilip icerigi
-- dogrudan sorgulanir).
create function pg_temp.g41_capture_detail(p_org uuid, p_lottery_id uuid) returns text
language plpgsql as $$
declare
  v_detail text;
begin
  begin
    perform public.lottery_lock(jsonb_build_object('organization_id', p_org, 'lottery_id', p_lottery_id));
    v_detail := null;
  exception when others then
    get stacked diagnostics v_detail = pg_exception_detail;
  end;
  return v_detail;
end;
$$;

select is(
  exists (
    select 1 from jsonb_array_elements(
      (pg_temp.g41_capture_detail('99101010-1010-1010-1010-101010101011', (select id from t99b_lot where name='havuz_bos')))::jsonb
    ) h
    where h->>'code' = 'havuz_bos'),
  true, 'B14: kilit_dogrulama detail''i GERCEK bir jsonb dizisi olarak COZUMLENDI ve havuz_bos kodunu ICERIYOR');               -- 131

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM N — düzeltme turu 2, madde 3: B7 su-seviyesi DETERMİNİSTİK kanıt.
-- Kendi izole fikstürü (period 2097-2098, 2 aday) — GERÇEKTEN en yüksek
-- numaralı adayı (rastgele atamadan SONRA sorguyla belirlenir) düşürür,
-- yeni aday ESKİ (şimdi boş) numarayı ALMAZ.
-- ════════════════════════════════════════════════════════════════════

reset role;
insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('99301010-0000-0000-0000-000000000015','99101010-1010-1010-1010-101010101011','H99 cH1','2097-2098',5,(select id from t99b_loc where name='merkez'));

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, location_id
) values
  ('99401010-0000-0000-0000-000000070001','99101010-1010-1010-1010-101010101011','2097-2098','H99','Bir','2092-09-15','VeliH1','05559971',(select id from t99b_loc where name='merkez')),
  ('99401010-0000-0000-0000-000000070002','99101010-1010-1010-1010-101010101011','2097-2098','H99','Iki','2092-08-15','VeliH2','05559972',(select id from t99b_loc where name='merkez'));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t99b_lot values ('hwm', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','99101010-1010-1010-1010-101010101011',
    'title','HWM','period','2097-2098','location_id',(select id from t99b_loc where name='merkez'),
    'ceremony_at', (now() + interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2097-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','tek_h','label','Tek','min_months',0,'max_months',120,
          'quota',2,'reserve_count',1,'class_ids', jsonb_build_array('99301010-0000-0000-0000-000000000015'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20)))
));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='hwm')));

reset role;
-- GERCEKTEN en yuksek numarali adayi (rastgele atamadan SONRA) sorguyla belirle.
create temporary table t99b_hwm_max as
select application_id, candidate_no from lottery_entries
where lottery_id=(select id from t99b_lot where name='hwm')
order by candidate_no desc limit 1;

update applications set lottery_position='havuz_disi', position_reason_code='yas_disi'
where id=(select application_id from t99b_hwm_max);

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, location_id
) values
  ('99401010-0000-0000-0000-000000070003','99101010-1010-1010-1010-101010101011','2097-2098','H99','Uc','2092-07-15','VeliH3','05559973',(select id from t99b_loc where name='merkez'));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.lottery_unlock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='hwm'),
  'unlock_reason_code','veri_duzeltme'));

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='hwm')));

reset role;
select is(
  (select candidate_no from lottery_entries
    where lottery_id=(select id from t99b_lot where name='hwm')
      and application_id='99401010-0000-0000-0000-000000070003'),
  (select candidate_no from t99b_hwm_max) + 1,
  'B7 (madde 3): en yuksek numarali aday dustukten sonra, YENI aday ESKI (bosalan) numarayi ALMAZ (max+1 devam eder)');         -- 132
select is(
  (select max_candidate_no from lotteries where id=(select id from t99b_lot where name='hwm')),
  (select candidate_no from t99b_hwm_max) + 1,
  'B7 (madde 3): lotteries.max_candidate_no su seviyesi dogru artti');                                                          -- 133
-- Düzeltme turu 3 (madde 2, kontrolör kararı): `application_id` koşulu
-- KALDIRILDI — bu koşulla assert HER ZAMAN 0 dönerdi (dusen adayin KENDİ
-- entries satırı zaten 3a'da silindi), mesajın iddia ettiği "eski numara
-- BAŞKA hiçbir adaya yeniden atanmadı"yı GERÇEKTEN ÖLÇMÜYORDU (ölü test).
select is(
  (select count(*)::int from lottery_entries where lottery_id=(select id from t99b_lot where name='hwm')
     and candidate_no = (select candidate_no from t99b_hwm_max)),
  0, 'B7 (madde 3): dusen adayin ESKI numarasi baska hicbir adaya YENIDEN ATANMADI');                                          -- 134

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM O — düzeltme turu 2, madde 4: B1 lock-reset — evre ilerletilmiş
-- (main, BÖLÜM G'den beri ceremony_stage='salon_girisi', draw_failed_at
-- DOLU) kurada unlock->relock -> ceremony_stage='bekliyor' + draw_failed_at
-- null (hem unlock'un KENDİ sıfırlaması hem lock'un sıfırlaması ayrı ayrı
-- kanıtlanır).
-- ════════════════════════════════════════════════════════════════════

select public.lottery_unlock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='main'),
  'unlock_reason_code','veri_duzeltme'));

reset role;
select is(
  (select ceremony_stage from lotteries where id=(select id from t99b_lot where name='main')),
  'bekliyor', 'madde 2+4: main unlock (evre onceden salon_girisi idi) HEMEN sonra ceremony_stage=bekliyor');                    -- 135
select is(
  (select draw_failed_at from lotteries where id=(select id from t99b_lot where name='main')),
  null, 'madde 2+4: main unlock HEMEN sonra draw_failed_at NULL');                                                              -- 136

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.lottery_lock(jsonb_build_object(
  'organization_id','99101010-1010-1010-1010-101010101011',
  'lottery_id', (select id from t99b_lot where name='main')));

reset role;
select is(
  (select ceremony_stage from lotteries where id=(select id from t99b_lot where name='main')),
  'bekliyor', 'madde 4: main relock SONRASI da ceremony_stage=bekliyor (lock kendi sifirlamasi)');                              -- 137
select is(
  (select draw_failed_at from lotteries where id=(select id from t99b_lot where name='main')),
  null, 'madde 4: main relock SONRASI da draw_failed_at NULL');                                                                 -- 138

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM P — düzeltme turu 2, madde 5: B5 ikizleri — lottery_set_stage'in
-- KENDİ actor_id-parametreli kapıları (g41_actor_role/g41_actor_location_
-- ids — auth.uid() DEĞİL) K (lokasyon) ve T (yetenek) İÇİN de reddeder.
-- ════════════════════════════════════════════════════════════════════

reset role;
-- Y5-4: K'nin olumlu set_stage çağrısı ana kuranın aşama zincirini değiştirirdi;
-- negatif BAŞKA OKULUN kurasıyla (C99) sınanır.
select throws_ok(
  $$select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','bbbbbb99-0000-0000-0000-000000000001',
      'lottery_id','99c01010-0000-0000-0000-000000000001','stage','baslatildi'))$$,
  'P0001','kura_bulunamadi','Y5-4 kampus B5 ikizi: K actor_id ile BASKA OKULUN (C99) kurasinda set_stage CAGIRAMAZ (kura_bulunamadi)'); -- 139

select throws_ok(
  format($$select public.lottery_set_stage(jsonb_build_object(
      'organization_id','99101010-1010-1010-1010-101010101011',
      'actor_id','cccccc99-0000-0000-0000-000000000001',
      'lottery_id','%s','stage','baslatildi'))$$,
    (select id::text from t99b_lot where name='main')),
  'P0001','yetkisiz','B5 ikizi: uyeligi olmayan T (lottery.manage YOK), actor_id ile set_stagei CAGIRAMAZ (g41_actor_role)');     -- 140

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM M — B12 (düzeltme turu 1, kontrolör kararı) + düzeltme turu 3
-- (madde 4, kontrolör kararı — konum TAŞINDI): PII kapısı TEK KAPSAMLI
-- assert olarak dosyanın GERÇEKTEN SONUNDA — BÖLÜM N/O/P'nin ÜRETTİĞİ
-- olaylar da (hwm'nin unlock/relock zinciri, main'in İKİNCİ unlock/relock
-- döngüsü) dahil, bu betiğin ürettiği TÜM lottery_events satırları
-- üzerinde. Önceki konum (BÖLÜM L'den hemen sonra) N/O/P'de yazılan
-- unlocked/rescheduled olaylarını TARAMIYORDU — kapsam boşluğuydu.
-- ════════════════════════════════════════════════════════════════════

reset role;
select is(
  (select bool_or(public.g41_pii_ihlali_var_mi(payload)) from lottery_events
    where organization_id = '99101010-1010-1010-1010-101010101011'),
  false, 'B12: bu betigin URETTIGI TUM lottery_events satirlari (unlocked/rescheduled DAHIL, BOLUM N/O/P dahil) PII kapisindan TEMIZ');                       -- 141
select ok(
  (select count(*)::int from lottery_events where organization_id = '99101010-1010-1010-1010-101010101011') >= 6,
  'B12 (pozitif kontrol): TARANAN kume gercekten COK-turlu (>=6 satir, unlocked/rescheduled/locked/beacon_pinned karisik)');    -- 142

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa99-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- G41 Görev 19 düzeltme turu 1 (B4, kontrolör kararı) — name_commitment
-- formülü artık BİR de SABİT-LİTERAL vektörle sınanıyor. Yukarıdaki #94
-- (payload_disc P3) kendi kendini BAĞIMSIZ yeniden-türeten bir assert'ti
-- (sql digest() ile depolanan değeri karşılaştırır) — formülü hiçbir sabit
-- değere BAĞLAMIYORDU. Burada nonce/ad/soyad/tarih SABİT
-- ('a1b2c3d4e5f6a7b8'|'Ada'|'Yilmaz'|'2020-05-01') ve beklenen sha256 hex
-- değeri literal yazılı: Postgres digest() (SQL) UTF-8/`|`-ayraçlı gövdeden
-- BİT-BİT bu sonucu üretmezse assert kırılır (P3/payload_disc fikstürüne
-- bağımlı DEĞİL — kendi başına bir SQL ifadesi). Vektörün Node crypto (TS)
-- ikizi silindi (Y3-3); vektör artık yalnız SQL formülünü sabitler,
-- çapraz-çalışma-zamanı karşılaştırması kalmadı.
-- ════════════════════════════════════════════════════════════════════
select is(
  encode(digest(
    convert_to('a1b2c3d4e5f6a7b8','UTF8') || convert_to('|','UTF8') ||
    convert_to('Ada','UTF8') || convert_to('|','UTF8') ||
    convert_to('Yilmaz','UTF8') || convert_to('|','UTF8') ||
    convert_to('2020-05-01','UTF8'), 'sha256'), 'hex'),
  '849886a7d0eb01df59a33190e833e21cdf59f3ded0cae2b036e6cda3ab1098c4',
  'name_commitment SABIT vektor: SQL digest() sabit girdiden beklenen sha256 hex degerini uretir (B4; TS ikizi silindi (Y3-3), vektor artik SQL formulunu sabitler)');           -- 143

select * from finish();
rollback;
