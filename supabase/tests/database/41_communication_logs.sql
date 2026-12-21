-- Dalga 4 (operasyon) Görev 11 — communication_logs + log_communication
-- testleri. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-operasyon/
-- gorev-11-brief.md (Görev 11 Adım 2, assert listesi AYNEN: "insert RPC-
-- yoluyla üç rol (owner/teacher başarılı, parent yetkisiz); direkt INSERT/
-- UPDATE/DELETE 42501 (append-only kanıtı); geçersiz slug gecersiz_girdi;
-- org-B izolasyon; audit satırı"). İskelet: 40_expenses.sql (yapı/CHECK/RLS/
-- değişmezlik/RPC-kapı sırası) + 37_staff_members.sql (teacher-org-geneli
-- SELECT fixture kalıbı).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/41_communication_
-- logs.sql" (son dosya 40_expenses.sql idi).
--
-- FİX TURU 1 (incelemeden sonra): action slug'ı 'olusturuldu' → 'uretildi'
-- (üst tasarım belgesi §5 + planın G13 adımı kilitlemiş), target_summary üst
-- sınırı 300 → 200 (design'ın AÇIK sayısı, test 28), kolon `actor_id` →
-- `created_by` (test 9 + tüm fixture/CHECK/değişmezlik insert'leri) BİRLİKTE
-- düzeltildi — plan sayısı (35) DEĞİŞMEDİ.

begin;
create extension if not exists pgtap with schema extensions;
select plan(31); -- Y5-3: 35→35 — öğretmenin "İKİ logu görür" (15) ve "başarıyla log kaydeder" (34) iddiaları olumsuza çevrildi · Y5-4b: 35→31 — teacher A41 ve veli A41'in dört iddiası (15, 16, 22, 34) iki hesabın fikstürüyle çıktı

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A41: owner (Y5-4b: teacher ve parent fikstürü çıktı).
-- Org B41: owner (izolasyon hedefi) — kendi logu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa41-0000-0000-0000-000000000001','authenticated','authenticated','owner-a41@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd41-0000-0000-0000-000000000001','authenticated','authenticated','owner-b41@test.local', now());

insert into organizations (id, name, slug) values
  ('41101010-1010-1010-1010-101010101011','Okul A41','okul-a41-test'),
  ('41101010-1010-1010-1010-101010101012','Okul B41','okul-b41-test');

insert into organization_members (organization_id, user_id, role) values
  ('41101010-1010-1010-1010-101010101011','aaaaaa41-0000-0000-0000-000000000001','owner'),
  ('41101010-1010-1010-1010-101010101012','dddddd41-0000-0000-0000-000000000001','owner');

-- communication_logs fixture — doğrudan-insert (superuser, RLS bypass): org
-- A'da İKİ log (RLS SELECT kapsam kanıtı için), org B'de BİR log (izolasyon
-- hedefi). deleteTarget: değişmezlik (append-only) testlerinin hedefi.
insert into communication_logs (id, organization_id, log_type, action, title, target_summary, recipient_count, created_by) values
  ('41701000-0000-0000-0000-000000000001','41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','Eksik Evrak Tebligatı','1 veli — Eksik Evrak Tebligatı',1,'aaaaaa41-0000-0000-0000-000000000001'),
  ('41701000-0000-0000-0000-000000000002','41101010-1010-1010-1010-101010101011','tebligat','yazdirildi','Eksik Evrak Tebligatı','1 veli — Eksik Evrak Tebligatı',1,'aaaaaa41-0000-0000-0000-000000000001'),
  ('41701000-0000-0000-0000-000000000003','41101010-1010-1010-1010-101010101012','tebligat','kopyalandi','Eksik Evrak Tebligatı','1 veli — Eksik Evrak Tebligatı',1,'dddddd41-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- (1)-(10) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','communication_logs','communication_logs tablosu var');                                                  -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='communication_logs'),
  true, 'communication_logs RLS açık');                                                                                             -- 2
select has_column('public','communication_logs','organization_id','organization_id kolonu var');                                   -- 3
select has_column('public','communication_logs','log_type','log_type kolonu var');                                                 -- 4
select has_column('public','communication_logs','action','action kolonu var');                                                     -- 5
select has_column('public','communication_logs','title','title kolonu var');                                                       -- 6
select has_column('public','communication_logs','target_summary','target_summary kolonu var');                                     -- 7
select has_column('public','communication_logs','recipient_count','recipient_count kolonu var');                                   -- 8
select has_column('public','communication_logs','created_by','created_by kolonu var');                                             -- 9
select has_column('public','communication_logs','created_at','created_at kolonu var');                                             -- 10

-- ════════════════════════════════════════════════════════════════════
-- (11)-(13) CHECK kısıtları: log_type/action sabit dizisi + recipient_count>=0.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
    values ('41101010-1010-1010-1010-101010101011','sms','kopyalandi','T','H',1,'aaaaaa41-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: geçersiz log_type reddedilir');                                                                            -- 11
select throws_ok(
  $$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
    values ('41101010-1010-1010-1010-101010101011','tebligat','gonderildi','T','H',1,'aaaaaa41-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: geçersiz action reddedilir');                                                                              -- 12
select throws_ok(
  $$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
    values ('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','T','H',-1,'aaaaaa41-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: negatif recipient_count reddedilir');                                                                      -- 13

-- ════════════════════════════════════════════════════════════════════
-- (14)-(18) RLS SELECT — owner/admin org-geneli, çapraz-kiracı izolasyon
-- (TASARIM KARARI 3).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa41-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from communication_logs where organization_id='41101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A41''ün İKİ logunu görür');                                                                             -- 14
reset role;

-- (15), (16) Y5-4b: öğretmen ve veli görmezlik iddiaları rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd41-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from communication_logs where organization_id='41101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B41 kendi org''unun logunu görür (simetri)');                                                               -- 17
select results_eq(
  $$select count(*)::int from communication_logs where organization_id='41101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B41 org-A41''ın loglarını GÖRMEZ (çapraz-kiracı izolasyon)');                                               -- 18
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (19)-(21) Değişmezlik: APPEND-ONLY — yazma yalnız RPC. owner BİLE
-- doğrudan INSERT/UPDATE/DELETE yapamaz (grant seviyesinde — TASARIM
-- KARARI 4, service_role DAHİL hiçbir role yazma grant'ı YOK).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa41-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
    values ('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','T','H',1,'aaaaaa41-0000-0000-0000-000000000001')$$,
  '42501', 'permission denied for table communication_logs',
  'değişmezlik: owner bile communication_logs''e doğrudan INSERT edemez (grant seviyesinde)');                                     -- 19
select throws_ok(
  $$update communication_logs set title = 'Degistirildi' where id = '41701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table communication_logs',
  'değişmezlik: owner bile communication_logs''i doğrudan UPDATE edemez (grant seviyesinde)');                                     -- 20
select throws_ok(
  $$delete from communication_logs where id = '41701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table communication_logs',
  'değişmezlik: owner bile communication_logs''ten doğrudan DELETE edemez (grant seviyesinde)');                                   -- 21
reset role;

-- (22) Y5-4b: veli rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (23)-(30) KAPI 3 (girdi) — owner A41 bağlamında.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa41-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','sms','kopyalandi','Baslik','1 veli — X',1)$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: geçersiz log_type (''sms'') gecersiz_girdi ile reddedilir');                                              -- 23
select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','gonderildi','Baslik','1 veli — X',1)$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: geçersiz action (''gonderildi'') gecersiz_girdi ile reddedilir');                                         -- 24
select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','   ','1 veli — X',1)$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: boş (yalnız boşluk) title gecersiz_girdi ile reddedilir');                                                -- 25
select throws_ok(
  format($$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi', %L, '1 veli — X',1)$$,
    repeat('a', 201)),
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: 201 karakterlik title gecersiz_girdi ile reddedilir');                                                    -- 26
select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','Baslik','   ',1)$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: boş (yalnız boşluk) target gecersiz_girdi ile reddedilir');                                               -- 27
select throws_ok(
  format($$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','Baslik', %L, 1)$$,
    repeat('a', 201)),
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: 201 karakterlik target gecersiz_girdi ile reddedilir (FİX TURU 1 — üst sınır 300''den 200''e indi)');     -- 28
select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','Baslik','1 veli — X',-1)$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: negatif recipient_count gecersiz_girdi ile reddedilir');                                                  -- 29
select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','Baslik','1 veli — X',null)$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_communication: null recipient_count gecersiz_girdi ile reddedilir');                                                     -- 30

-- ════════════════════════════════════════════════════════════════════
-- (31)-(33) Başarı: owner YENİ log kaydeder — uuid döner, satır DOĞRU
-- alanlarla eklendi, audit_log 'communication.logged' diff log_type+action
-- TAŞIR (minimal — title/target/count YAZILMAZ).
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  v_id uuid;
begin
  select public.log_communication(
    '41101010-1010-1010-1010-101010101011', 'tebligat', 'yazdirildi',
    'Eksik Evrak Veli Tebligatı', '1 veli — Eksik Evrak Veli Tebligatı', 1
  ) into v_id;
  if v_id is null then
    raise exception 'log_communication uuid dönmedi';
  end if;
  perform set_config('pgtap.new_log_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.new_log_id', true) is not null,
  'RPC log_communication: owner başarıyla YENİ log kaydeder, uuid döner');                                                          -- 31

select results_eq(
  format($$select log_type, action, title, target_summary, recipient_count from communication_logs where id = %L$$,
    current_setting('pgtap.new_log_id')::uuid),
  $$values ('tebligat'::text, 'yazdirildi'::text, 'Eksik Evrak Veli Tebligatı'::text, '1 veli — Eksik Evrak Veli Tebligatı'::text, 1)$$,
  'log_communication: yeni satır DOĞRU alanlarla eklendi');                                                                         -- 32

select ok(
  (select diff = jsonb_build_object('log_type', 'tebligat', 'action', 'yazdirildi')
   from audit_log where organization_id='41101010-1010-1010-1010-101010101011'
     and action='communication.logged' and entity_id=current_setting('pgtap.new_log_id')::uuid),
  'log_communication: audit_log communication.logged diff log_type+action TAŞIR (minimal)');                                       -- 33
reset role;

-- (34) Y5-4b: öğretmen rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (35) org-B izolasyonu: owner B41, org-A41 için KENDİ kimliğiyle log
-- yazmaya çalışır → yetkisiz (current_role(org-A41) owner-B için NULL/''
-- döner).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd41-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_communication('41101010-1010-1010-1010-101010101011','tebligat','kopyalandi','Baslik','1 veli — X',1)$$,
  'P0001', 'yetkisiz',
  'RPC log_communication: owner B41, org-A41''e KENDİ hesabıyla log yazamaz (çapraz-kiracı izolasyon)');                            -- 35
reset role;

select * from finish();
rollback;
