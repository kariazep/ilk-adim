-- G22 Faz 1 — child_guardians 4 yeni kolon + guardian_court_orders şeması +
-- child_contacts/attendance bileşik köprüsü + tek-birincil unique index +
-- deferred constraint trigger (check_guardian_invariants) + backfill
-- idempotenliği testleri. Kaynak: G22 Faz 1 görev kartı (Opus) DOĞRULAMA.
-- İskelet: 54_drivers.sql (iki-org fikstürü + değişmezlik üçlüsü + anon
-- kilidi kalıpları), 09_children.sql:125-147 (iki-org fikstür üslubu),
-- 22_consents.sql (org.admin TEK-dal SELECT policy test kalıbı, throws_ok
-- 4-argümanlı biçim).
--
-- ÖNEMLİ (deferred constraint trigger testi — repoda İLK örnek): trigger
-- `deferrable initially deferred` olduğundan varsayılan olarak yalnız
-- COMMIT anında tetiklenir; bu dosya `begin;...rollback;` sarmalı olduğundan
-- HİÇBİR COMMIT gerçekleşmez — ihlal testleri `set constraints
-- check_guardian_invariants_trg immediate;` KOŞTURULARAK (mevcut transaction
-- için kip değiştirilir) tetiklenir. Bu satırlar HAM SQL olarak (select
-- ile sarmalanmadan) yazılır — "set local role ..." emsali AYNEN, TAP
-- sonucu üretmezler.
--
-- Fikstür sırası: org A57 (owner; Y5-4b: teacher+parent kalktı) + org B57 (owner, çapraz-
-- kiracı hedefi) → children/guardians/child_guardians (HER biri backfill
-- kuralına UYUMLU kurulur — ilk "set constraints ... immediate" anında
-- pending TÜM olaylar denetlenir, fikstürün kendisi uyumsuzsa dosya baştan
-- patlar) → classA57 + child_contacts (attendance testleri için).

begin;
create extension if not exists pgtap with schema extensions;
select plan(52); -- Y3-4a: 55→54 — mfa_aal2_kapisi varlık iddiası (#55) düştü: politika katmanı söküldü · Y5-4b: 54→52 — rol dışı üyelik süpürmesi: teacher A57 ve parent A57 hesapları ile üyelikleri, onlarla koşan (47) ve (48) silindi

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa57-0000-0000-0000-000000000001','authenticated','authenticated','owner-a57@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd57-0000-0000-0000-000000000001','authenticated','authenticated','owner-b57@test.local', now());

insert into organizations (id, name, slug) values
  ('57101010-1010-1010-1010-101010101011','Okul A57','okul-a57-test'),
  ('57101010-1010-1010-1010-101010101012','Okul B57','okul-b57-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('57101010-1010-1010-1010-101010101011','aaaaaa57-0000-0000-0000-000000000001','owner','active'),
  ('57101010-1010-1010-1010-101010101012','dddddd57-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('57201000-0000-0000-0000-000000000001','57101010-1010-1010-1010-101010101011','SinifA57','2026-2027');

-- children — her biri tek bir senaryonun hedefi.
insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('57401000-0000-0000-0000-000000000001','57101010-1010-1010-1010-101010101011','Cocuk57','Lone','2023-01-01'),   -- guardian_court_orders hedefi
  ('57401000-0000-0000-0000-000000000002','57101010-1010-1010-1010-101010101011','Cocuk57','Uniq','2023-01-02'),   -- tek-birincil index testi
  ('57401000-0000-0000-0000-000000000003','57101010-1010-1010-1010-101010101011','Cocuk57','Check1','2023-01-03'), -- emergency_priority CHECK
  ('57401000-0000-0000-0000-000000000004','57101010-1010-1010-1010-101010101011','Cocuk57','Check2','2023-01-04'), -- notes CHECK
  ('57401000-0000-0000-0000-000000000005','57101010-1010-1010-1010-101010101011','Cocuk57','Del','2023-01-05'),    -- DELETE degismezlik testi
  ('57401000-0000-0000-0000-000000000006','57101010-1010-1010-1010-101010101011','Cocuk57','Prim','2023-01-06'),   -- is_primary=false degismezlik testi
  ('57401000-0000-0000-0000-000000000007','57101010-1010-1010-1010-101010101011','Cocuk57','Legal','2023-01-07'),  -- is_legal_representative=false degismezlik testi
  ('57401000-0000-0000-0000-000000000008','57101010-1010-1010-1010-101010101011','Cocuk57','Happy','2023-01-08'),  -- mutlu-yol deferred testi
  ('57401000-0000-0000-0000-000000000009','57101010-1010-1010-1010-101010101011','Cocuk57','Att','2023-01-09'),    -- attendance/child_contacts testi
  ('57401000-0000-0000-0000-000000000010','57101010-1010-1010-1010-101010101011','Cocuk57','Solo','2023-01-10'),   -- GERCEKTEN tek-bagli cocuk: bagi silinince 0'a duser
  ('57401000-0000-0000-0000-000000000011','57101010-1010-1010-1010-101010101011','Cocuk57','Cascade','2023-01-11'),-- children satiri hard-delete edilince cascade testi
  ('57401000-0000-0000-0000-000000000012','57101010-1010-1010-1010-101010101011','Cocuk57','MoveSrc','2023-01-12'),-- OLD.child_id dali: bag baska cocuga tasininca kaynak 0'a duser
  ('57401000-0000-0000-0000-000000000013','57101010-1010-1010-1010-101010101011','Cocuk57','MoveDst','2023-01-13');-- NEW.child_id dali: bagi devralan hedef (kendisi uyumlu kalir)

insert into guardians (id, organization_id, full_name, phone) values
  ('57501000-0000-0000-0000-000000000001','57101010-1010-1010-1010-101010101011','Veli57 Lone','05570000001'),
  ('57501000-0000-0000-0000-000000000002','57101010-1010-1010-1010-101010101011','Veli57 UniqA','05570000002'),
  ('57501000-0000-0000-0000-000000000003','57101010-1010-1010-1010-101010101011','Veli57 UniqB','05570000003'),
  ('57501000-0000-0000-0000-000000000004','57101010-1010-1010-1010-101010101011','Veli57 Check1','05570000004'),
  ('57501000-0000-0000-0000-000000000005','57101010-1010-1010-1010-101010101011','Veli57 Check2','05570000005'),
  ('57501000-0000-0000-0000-000000000006','57101010-1010-1010-1010-101010101011','Veli57 DelA','05570000006'),
  ('57501000-0000-0000-0000-000000000007','57101010-1010-1010-1010-101010101011','Veli57 DelB','05570000007'),
  ('57501000-0000-0000-0000-000000000008','57101010-1010-1010-1010-101010101011','Veli57 Prim','05570000008'),
  ('57501000-0000-0000-0000-000000000009','57101010-1010-1010-1010-101010101011','Veli57 Legal','05570000009'),
  ('57501000-0000-0000-0000-000000000010','57101010-1010-1010-1010-101010101011','Veli57 HappyA','05570000010'),
  ('57501000-0000-0000-0000-000000000011','57101010-1010-1010-1010-101010101011','Veli57 HappyB','05570000011'),
  ('57501000-0000-0000-0000-000000000012','57101010-1010-1010-1010-101010101011','Veli57 Solo','05570000012'),
  ('57501000-0000-0000-0000-000000000013','57101010-1010-1010-1010-101010101011','Veli57 Cascade','05570000013'),
  ('57501000-0000-0000-0000-000000000014','57101010-1010-1010-1010-101010101011','Veli57 MoveSrc','05570000014');

-- child_guardians — HER bağlı çocuk tam uyumlu kurulur (1 birincil + tüm
-- satırlar yasal temsilci) — ilk "set constraints ... immediate" anında
-- fikstürün kendisi patlamasın diye.
insert into child_guardians (id, organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('57601000-0000-0000-0000-000000000001','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000001','57501000-0000-0000-0000-000000000001','anne',true,true),   -- Lone
  ('57601000-0000-0000-0000-000000000002','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000002','57501000-0000-0000-0000-000000000002','anne',true,true),   -- Uniq (mevcut tek bag)
  ('57601000-0000-0000-0000-000000000005','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000005','57501000-0000-0000-0000-000000000006','anne',true,true),   -- Del bagA (primary+legal)
  ('57601000-0000-0000-0000-000000000006','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000005','57501000-0000-0000-0000-000000000007','baba',false,false), -- Del bagB (ikincil)
  ('57601000-0000-0000-0000-000000000007','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000006','57501000-0000-0000-0000-000000000008','anne',true,true),   -- Prim
  ('57601000-0000-0000-0000-000000000008','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000007','57501000-0000-0000-0000-000000000009','anne',true,true),   -- Legal
  ('57601000-0000-0000-0000-000000000009','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000008','57501000-0000-0000-0000-000000000010','anne',true,true),   -- Happy bagA
  ('57601000-0000-0000-0000-000000000010','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000008','57501000-0000-0000-0000-000000000011','baba',false,true),  -- Happy bagB
  ('57601000-0000-0000-0000-000000000011','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000010','57501000-0000-0000-0000-000000000012','anne',true,true),   -- Solo (GERCEK tek bag)
  ('57601000-0000-0000-0000-000000000012','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000011','57501000-0000-0000-0000-000000000013','anne',true,true),   -- Cascade (children hard-delete hedefi)
  ('57601000-0000-0000-0000-000000000013','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000012','57501000-0000-0000-0000-000000000014','anne',true,true);   -- MoveSrc'nin TEK bagi (asagida MoveDst'ye tasinacak)

-- guardian_court_orders — org A57'nin child57-Lone bağına bağlı 1 kayıt.
insert into guardian_court_orders (id, organization_id, child_guardian_id, court_decision_date, court_decision_no, court_name) values
  ('57701000-0000-0000-0000-000000000001','57101010-1010-1010-1010-101010101011','57601000-0000-0000-0000-000000000001',
   '2026-01-15','2026/123','Istanbul Aile Mahkemesi 3. Aile Mahkemesi');

-- child_contacts — attendance.picked_up_by_contact testleri için.
insert into child_contacts (id, organization_id, child_id, name, relationship, phone, can_pickup, status) values
  ('57801000-0000-0000-0000-000000000001','57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000009',
   'Kisi57 Att','Teyze','05570000099',true,'approved');

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','guardian_court_orders','guardian_court_orders tablosu var');                                             -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='guardian_court_orders'),
  true, 'guardian_court_orders RLS acik');                                                                                           -- 2
select ok(
  exists(
    select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
     where c.relname='guardian_court_orders' and t.tgname='set_updated_at'
  ),
  'Yapi: guardian_court_orders set_updated_at trigger var');                                                                          -- 3
select has_column('public','child_guardians','is_legal_representative','child_guardians.is_legal_representative kolonu var');       -- 4
select has_column('public','child_guardians','receives_notifications','child_guardians.receives_notifications kolonu var');         -- 5
select has_column('public','child_guardians','emergency_priority','child_guardians.emergency_priority kolonu var');                 -- 6
select has_column('public','child_guardians','notes','child_guardians.notes kolonu var');                                           -- 7
select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and table_name='child_guardians' and is_nullable='NO'
       and column_name in ('is_legal_representative','receives_notifications')$$,
  array[2], 'Yapi: child_guardians iki YENI NOT NULL kolon (is_legal_representative/receives_notifications)');                      -- 8
select has_column('public','guardian_court_orders','organization_id','guardian_court_orders.organization_id kolonu var');           -- 9
select has_column('public','guardian_court_orders','id','guardian_court_orders.id kolonu var');                                     -- 10
select has_column('public','guardian_court_orders','child_guardian_id','guardian_court_orders.child_guardian_id kolonu var');       -- 11
select has_column('public','guardian_court_orders','court_decision_date','guardian_court_orders.court_decision_date kolonu var');   -- 12
select has_column('public','guardian_court_orders','court_decision_no','guardian_court_orders.court_decision_no kolonu var');       -- 13
select has_column('public','guardian_court_orders','court_name','guardian_court_orders.court_name kolonu var');                     -- 14
select has_column('public','guardian_court_orders','document_path','guardian_court_orders.document_path kolonu var');               -- 15
select has_column('public','guardian_court_orders','created_at','guardian_court_orders.created_at kolonu var');                     -- 16
select has_column('public','guardian_court_orders','updated_at','guardian_court_orders.updated_at kolonu var');                     -- 17
select has_column('public','attendance','picked_up_by_contact','attendance.picked_up_by_contact kolonu var');                       -- 18
select ok(
  exists(select 1 from pg_constraint where conname='child_contacts_organization_id_id_key' and contype='u'),
  'Yapi: child_contacts (organization_id, id) UNIQUE kisiti var');                                                                    -- 19
select ok(
  exists(
    select 1 from pg_constraint
     where conname='attendance_organization_id_picked_up_by_contact_fkey' and contype='f'
       and array_length(conkey,1) = 2
  ),
  'Yapi: attendance bilesik FK (organization_id, picked_up_by_contact) -> child_contacts var (iki kolonlu)');                        -- 20
select ok(
  exists(select 1 from pg_constraint where conname='attendance_picked_up_by_exclusive_check' and contype='c'),
  'Yapi: attendance karsilikli-dislama CHECK kisiti var');                                                                            -- 21
select ok(
  exists(select 1 from pg_constraint where conname='child_guardians_emergency_priority_check' and contype='c'),
  'Yapi: child_guardians emergency_priority CHECK kisiti var');                                                                       -- 22
select ok(
  exists(select 1 from pg_constraint where conname='child_guardians_notes_check' and contype='c'),
  'Yapi: child_guardians notes uzunluk CHECK kisiti var');                                                                            -- 23
select ok(
  exists(select 1 from pg_indexes where schemaname='public' and tablename='child_guardians'
          and indexname='child_guardians_tek_birincil_idx'),
  'Yapi: child_guardians_tek_birincil_idx (kismi unique) var');                                                                       -- 24
select has_function('public','check_guardian_invariants', array[]::name[], 'check_guardian_invariants fonksiyonu var');             -- 25
select ok(
  exists(
    select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
     where c.relname='child_guardians' and t.tgname='check_guardian_invariants_trg'
       and t.tgdeferrable and t.tginitdeferred
  ),
  'Yapi: check_guardian_invariants_trg DEFERRABLE + INITIALLY DEFERRED');                                                             -- 26
-- G25 Faz 2 — `permissive='PERMISSIVE'` filtresi EKLENDİ. Gerekçe (tarihçe): G25'in DO döngüsü
-- (20260817110000_g25_mfa_aal_politika.sql) RLS'li HER public tabloya RESTRICTIVE bir politika
-- eklemişti (mfa_aal2_kapisi; politika katmanı silindi (Y3-4a)). Filtre kalır: assert'in NİYETİ
-- DEĞİŞMEDİ — "yazma İZNİ AÇAN policy yok"; restrictive politika izin AÇMAZ, yalnız kısıtlar
-- (yazma hâlâ default-deny).
select results_eq(
  $$select count(*)::int from pg_policies
     where schemaname='public' and tablename='guardian_court_orders'
       and permissive='PERMISSIVE'$$,
  array[1], 'guardian_court_orders: TEK permissive policy var (yalniz select, yazma policy YOK)');                                    -- 27

-- ════════════════════════════════════════════════════════════════════
-- A2. Kolon varsayılanları — mevcut RPC'nin (upsert_child_with_guardians,
--    Faz 2'ye kadar DEĞİŞMEYECEK) child_guardians'a yazdığı YEDİ kolonu
--    (organization_id, child_id, guardian_id, relation, is_primary,
--    can_pickup, is_emergency_contact) BİREBİR taklit eden ÇIPLAK bir insert
--    — is_legal_representative/receives_notifications YENİ kolonlarının
--    varsayılanı doğru mu? SAVEPOINT ile sarılır: is_primary=false ile
--    dahi kurulsa, satır DEFERRED kuyruğa girer ve dosyanın İLK "set
--    constraints ... immediate"i (Bölüm D) bu child_id için YENİDEN
--    sorgu atıp "0 birincil/0 temsilci" bulabilirdi (çocuk57-Att'ın BAŞKA
--    bağı yok) — `rollback to savepoint` bekleyen trigger OLAYINI da
--    GERÇEKTEN iptal eder (elle DELETE yetmez: kuyrukta "satır artık yok"
--    olayı kalır, kontrol anında yine 0 bulur ve gecersiz_durum fırlatırdı).
-- ════════════════════════════════════════════════════════════════════
savepoint g22_varsayilan_test;
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact)
values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000009','57501000-0000-0000-0000-000000000001','anne',false,true,false);
select is(
  (select is_legal_representative from child_guardians
    where organization_id='57101010-1010-1010-1010-101010101011'
      and child_id='57401000-0000-0000-0000-000000000009'
      and guardian_id='57501000-0000-0000-0000-000000000001'),
  false, 'varsayilan: 7-kolonlu ciplak insert (mevcut RPC listesi) -> is_legal_representative=false');                              -- 28
select is(
  (select receives_notifications from child_guardians
    where organization_id='57101010-1010-1010-1010-101010101011'
      and child_id='57401000-0000-0000-0000-000000000009'
      and guardian_id='57501000-0000-0000-0000-000000000001'),
  true, 'varsayilan: 7-kolonlu ciplak insert (mevcut RPC listesi) -> receives_notifications=true');                                 -- 29
rollback to savepoint g22_varsayilan_test;

-- ════════════════════════════════════════════════════════════════════
-- B. CHECK negatifleri/pozitifleri (postgres rolunde).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative, emergency_priority)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000003','57501000-0000-0000-0000-000000000004','anne',true,true,0)$$,
  '23514', null, 'check: emergency_priority=0 (child_guardians_emergency_priority_check) reddedilir');                              -- 30
select lives_ok(
  $$insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative, emergency_priority)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000003','57501000-0000-0000-0000-000000000004','anne',true,true,5)$$,
  'pozitif: emergency_priority=5 kabul edilir (CHECK reddetmiyor)');                                                                  -- 31
select throws_ok(
  format($$insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative, notes)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000004','57501000-0000-0000-0000-000000000005','anne',true,true,%L)$$,
    repeat('a', 501)),
  '23514', null, 'check: 501 karakterlik notes (child_guardians_notes_check) reddedilir');                                           -- 32
select lives_ok(
  format($$insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative, notes)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000004','57501000-0000-0000-0000-000000000005','anne',true,true,%L)$$,
    repeat('a', 500)),
  'pozitif: 500 karakterlik notes kabul edilir (sinir degeri, CHECK reddetmiyor)');                                                  -- 33
select throws_ok(
  $$insert into attendance (organization_id, child_id, class_id, date, status, recorded_by, picked_up_by, picked_up_by_contact)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000009','57201000-0000-0000-0000-000000000001',
            '2026-09-01','present','aaaaaa57-0000-0000-0000-000000000001',
            '57501000-0000-0000-0000-000000000001','57801000-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: picked_up_by VE picked_up_by_contact birlikte dolu (attendance_picked_up_by_exclusive_check) reddedilir');  -- 34
select lives_ok(
  $$insert into attendance (organization_id, child_id, class_id, date, status, recorded_by, picked_up_by_contact)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000009','57201000-0000-0000-0000-000000000001',
            '2026-09-01','present','aaaaaa57-0000-0000-0000-000000000001','57801000-0000-0000-0000-000000000001')$$,
  'pozitif: yalniz picked_up_by_contact dolu kabul edilir (CHECK+bilesik FK gecer)');                                                -- 35

-- ════════════════════════════════════════════════════════════════════
-- C. Tek-birincil unique index — child57-Uniq zaten 1 birincil bagli;
--    IKINCI is_primary=true satiri (farkli guardian) reddedilir.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative)
    values ('57101010-1010-1010-1010-101010101011','57401000-0000-0000-0000-000000000002','57501000-0000-0000-0000-000000000003','baba',true,true)$$,
  '23505', null, 'unique: ayni cocuga IKINCI is_primary=true satiri (child_guardians_tek_birincil_idx) reddedilir');                 -- 36

-- ════════════════════════════════════════════════════════════════════
-- D. Küme değişmezi — deferred constraint trigger. `set constraints ...
--    immediate` HAM SQL olarak (throws_ok/lives_ok DIŞINDA) koşturulur;
--    ilk çağrıda o ana kadarki TÜM bekleyen olaylar denetlenir (fikstür
--    zaten uyumlu kuruldugundan burada patlamaz).
-- ════════════════════════════════════════════════════════════════════
set constraints check_guardian_invariants_trg immediate;

-- D1: child57-Del'in birincil+temsilci bağı silinince geriye kalan tek bağ
-- (ikincil, temsilci degil) kurala uymaz -> gecersiz_durum. EK KAPSAM: bu
-- senaryoda toplam satir sayisi 1'de kalir (0'a DUSMEZ) — D1b'nin (asagida)
-- "0'a duser" durumundan FARKLI bir yolla ayni kontrole (v_primary_count=0)
-- ulasildigini kanitlar.
select throws_ok(
  $$delete from child_guardians where id = '57601000-0000-0000-0000-000000000005'$$,
  'P0001','gecersiz_durum','deferred: birincil bagin DELETE edilmesi, geriye kurala uymayan bag kalinca gecersiz_durum');            -- 37

-- D1b: GERCEKTEN tek bagli cocuk (child57-Solo) — TEK bagi silinince toplam
-- 0'a duser. Duzeltme turu 1 (kontrolor ruling'i): bagi OLAN bir cocuk
-- dogrudan DML ile asla sifira indirgenemez -> gecersiz_durum (v_primary_
-- count=0 VE v_legal_count=0 ayni anda, tek denetimden gecer).
select throws_ok(
  $$delete from child_guardians where id = '57601000-0000-0000-0000-000000000011'$$,
  'P0001','gecersiz_durum','deferred: gercekten tek bagli cocugun TEK bagi silinip 0''a dusunce gecersiz_durum');                    -- 38

-- D1c: CASCADE yolu — children satirinin KENDISI silinince (child_guardians
-- cascade ile birlikte gider) kural ATLANIR, HATA VERMEZ (fail-closed
-- DEGIL: children'da satir artik yok, "not exists" kontrolu devreye girer).
select lives_ok(
  $$delete from children where id = '57401000-0000-0000-0000-000000000011'$$,
  'cascade: children satirinin kendisi silinince (child_guardians cascade ile gider) trigger HATA VERMEZ');                          -- 39

-- D2: child57-Prim'in TEK bağının is_primary=false yapılması -> 0 birincil.
select throws_ok(
  $$update child_guardians set is_primary = false where id = '57601000-0000-0000-0000-000000000007'$$,
  'P0001','gecersiz_durum','deferred: son birincilin is_primary=false yapilmasi gecersiz_durum');                                    -- 40

-- D3: child57-Legal'in TEK bağının is_legal_representative=false yapılması.
select throws_ok(
  $$update child_guardians set is_legal_representative = false where id = '57601000-0000-0000-0000-000000000008'$$,
  'P0001','gecersiz_durum','deferred: son yasal temsilcinin is_legal_representative=false yapilmasi gecersiz_durum');                -- 41

-- D4: MUTLU YOL — deferred kipte gecici ihlal (0 birincile duser, sonra
-- baska satirda tekrar 1'e doner) COMMIT/immediate anina kadar HATA VERMEZ.
set constraints check_guardian_invariants_trg deferred;
select lives_ok(
  $$update child_guardians set is_primary = false where id = '57601000-0000-0000-0000-000000000009'$$,
  'mutlu yol: deferred kipte gecici 0-birincil ADIMI hata vermez (kontrol COMMIT/immediate''e ertelendi)');                          -- 42
select lives_ok(
  $$update child_guardians set is_primary = true where id = '57601000-0000-0000-0000-000000000010'$$,
  'mutlu yol: ayni transaction icinde baska satira is_primary=true tasinmasi hata vermez');                                          -- 43
select lives_ok(
  $$set constraints check_guardian_invariants_trg immediate$$,
  'mutlu yol: immediate''e donulunce kume SON HALI uyumlu oldugundan HATASIZ gecer');                                                -- 44
set constraints check_guardian_invariants_trg deferred;

-- D5: OLD/NEW ÇİFT-KONTROL dalı (fix turu 2 — önceki D5 totolojikti: children/
-- guardians INSERT'i child_guardians'a HİÇ dokunmadığından trigger zaten
-- ateşlenemezdi, iki lives_ok da koşulsuz geçerdi). GERÇEK test: bir bağ
-- BAŞKA bir çocuğa TAŞINIRSA (`update ... set child_id = ...`), kaynak
-- (OLD.child_id) da denetlenir. child57-MoveSrc'nin TEK bağı child57-
-- MoveDst'ye taşınınca kaynakta 0 bağ kalır -> gecersiz_durum (hedefin
-- KENDİSİ bağı devralınca uyumlu hale gelir — primary=1, legal=1 — ama
-- kaynağın ihlali UPDATE'in TAMAMINI reddettirir; satır-trigger'ı iki
-- child_id'yi de aynı çağrıda denetler).
set constraints check_guardian_invariants_trg immediate;
select throws_ok(
  $$update child_guardians set child_id = '57401000-0000-0000-0000-000000000013'
     where id = '57601000-0000-0000-0000-000000000013'$$,
  'P0001','gecersiz_durum','deferred: bag baska cocuga tasininca (child_id degisince) kaynak 0 baga duser -> OLD.child_id denetimi gecersiz_durum firlatir');                -- 45

-- ════════════════════════════════════════════════════════════════════
-- E. guardian_court_orders — RLS/izolasyon + degismezlik uclusu + anon.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa57-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from guardian_court_orders$$, array[1],
  'guardian_court_orders: org A57 owner''i KENDI org''unun 1 kaydini gorur');                                                        -- 46

-- Y5-4b: (47) teacher A57 ve (48) parent A57 olumsuzlari silindi.

select set_config('request.jwt.claims','{"sub":"dddddd57-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is_empty($$select id from guardian_court_orders$$, 'guardian_court_orders: capraz-kiraci - org B57 owner''i org A57''nin kaydini GOREMEZ'); -- 49

select set_config('request.jwt.claims','{"sub":"aaaaaa57-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into guardian_court_orders (organization_id, child_guardian_id, court_decision_date, court_decision_no, court_name)
    values ('57101010-1010-1010-1010-101010101011','57601000-0000-0000-0000-000000000002','2026-01-01','2026/999','Test Mahkemesi')$$,
  '42501', 'permission denied for table guardian_court_orders',
  'degismezlik: owner guardian_court_orders''a dogrudan INSERT edemez');                                                             -- 50
select throws_ok(
  $$update guardian_court_orders set court_name = 'X' where id = '57701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table guardian_court_orders',
  'degismezlik: owner guardian_court_orders''i dogrudan UPDATE edemez');                                                             -- 51
select throws_ok(
  $$delete from guardian_court_orders where id = '57701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table guardian_court_orders',
  'degismezlik: owner guardian_court_orders''tan dogrudan DELETE edemez');                                                           -- 52
reset role;

set local role anon;
select throws_ok(
  $$select id from guardian_court_orders$$,
  '42501', 'permission denied for table guardian_court_orders',
  'anon: guardian_court_orders''a SELECT bile yapamaz');                                                                             -- 53
reset role;

-- ════════════════════════════════════════════════════════════════════
-- F. Backfill idempotenligi (seed verisi DAHIL, postgres rolunde) —
--    tabloda is_primary=true olan HER satirin is_legal_representative=true
--    olmasi gerekir (20260814110000'in backfill'i + bu dosyanin fiksturu
--    zaten uyumlu kuruldu).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from child_guardians where is_primary and not is_legal_representative$$,
  array[0], 'backfill idempotenligi: is_primary=true olan HICBIR satirda is_legal_representative=false degil (seed dahil)');         -- 54

-- (55) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

select * from finish();
rollback;
