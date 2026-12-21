begin;
create extension if not exists pgtap with schema extensions;
select plan(47); -- Y5-2: 49→48 — parent59 görünürlük iddiası (39) kalktı (veli politikası düştü); sondaki numara yorumları eski numaraları korur · Y5-3: 48→48 — "teacher59 YALNIZ kendi sınıfının satırlarını görür" (38) "GÖREMEZ"e çevrildi (class_memberships_teacher_select düştü) · Y5-4b: 48→47 — rol dışı üyelik süpürmesi: teacher59 ve parent59 hesapları ile üyelikleri, teacher59 ile koşan (38) silindi; çocuk / veli fikstür satırları sayımlar için durur

-- G23 Faz 1 — sınıf üyelik tarihçesi: class_memberships tablosu + senkron
-- children trigger'ı (sync_class_membership_trg) + backfill + bileşik
-- org-FK ön-koşulları. Kaynak: G23 Faz 1 görev kartı (Opus) §6.3. İskelet:
-- 57_vasi_veli.sql başlık yorumu ve Kurulum bölümü (iki-org fikstürü, begin;…rollback; sarmalı,
-- plan(N)), 55_driver_rpc.sql (ACL/kilit negatifi kalıbı), 54_drivers.sql
-- (Yapı bölümü pg_constraint/pg_trigger/pg_indexes sorgu biçimi).
--
-- Fikstür: org A59 (owner; Y5-4b: teacher [SinifA59_1] ve parent
-- [ChildParentVis] hesapları kalktı) + org B59 (owner, çapraz-kiracı hedefi).
-- 4 sınıf (SinifA59_1/2/3 + SinifB59_1) + 10 çocuk (org A, her biri TEK bir
-- senaryonun hedefi) + 1 çocuk (org B). Anti-pattern K4 gereği: HER negatif
-- üyelik-aralığı assert'inin eşleşen pozitifi + fikstür sonrası/HER
-- senaryodan sonra class_memberships satır-sayısı sigorta assert'i VAR.
--
-- Senaryo sırası (tümü postgres rolünde/RLS-bypass — CHECK/UNIQUE kısıtları
-- ve trigger davranışı test edilir): fikstür → Yapı → sigorta#0 → 6 trigger
-- senaryosu (her biri kendi sigortasıyla) → kısıt negatifleri (23505/23514)
-- + aynı-gün kapat+aç lives_ok → BURADAN SONRA authenticated role'e geçilip
-- RLS izolasyonu + yazma kilidi + ACL test edilir (veri artık sabit) →
-- backfill/seed değişmezleri.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa59-0000-0000-0000-000000000001','authenticated','authenticated','owner-a59@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd59-0000-0000-0000-000000000001','authenticated','authenticated','owner-b59@test.local', now());

insert into organizations (id, name, slug) values
  ('59101010-1010-1010-1010-101010101011','Okul A59','okul-a59-test'),
  ('59101010-1010-1010-1010-101010101012','Okul B59','okul-b59-test');

insert into organization_members (organization_id, user_id, role) values
  ('59101010-1010-1010-1010-101010101011','aaaaaa59-0000-0000-0000-000000000001','owner'),
  ('59101010-1010-1010-1010-101010101012','dddddd59-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('59201000-0000-0000-0000-000000000001','59101010-1010-1010-1010-101010101011','SinifA59_1','2026-2027'),
  ('59201000-0000-0000-0000-000000000002','59101010-1010-1010-1010-101010101011','SinifA59_2','2026-2027'),
  ('59201000-0000-0000-0000-000000000003','59101010-1010-1010-1010-101010101011','SinifA59_3','2026-2027'),
  ('59201000-0000-0000-0000-000000000004','59101010-1010-1010-1010-101010101012','SinifB59_1','2026-2027');


-- Çocuklar — her biri TEK bir senaryonun hedefi (0001-0010 org A59;
-- 0021 org B59). class_id DOLU olanlar INSERT anında trigger'ı tetikler
-- ve otomatik açık üyelik doğurur (fixture-sigorta bunu doğrular).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('59401000-0000-0000-0000-000000000001','59101010-1010-1010-1010-101010101011',null,                                       'Cocuk59','Assign','2022-01-01'),   -- senaryo1: sinifsiz -> ata
  ('59401000-0000-0000-0000-000000000002','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','Change','2022-01-02'),   -- senaryo2: sinif degistir
  ('59401000-0000-0000-0000-000000000003','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','Clear','2022-01-03'),    -- senaryo3: null a cek
  ('59401000-0000-0000-0000-000000000004','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','SoftDel','2022-01-04'),  -- senaryo4: cocuk soft-delete
  ('59401000-0000-0000-0000-000000000005','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000003','Cocuk59','ClassDel','2022-01-05'), -- senaryo5: sinif soft-delete zinciri
  ('59401000-0000-0000-0000-000000000006','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','Noop','2022-01-06'),     -- senaryo6: no-op update
  ('59401000-0000-0000-0000-000000000007','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','TeacherVis','2022-01-07'), -- RLS: teacher pozitif
  ('59401000-0000-0000-0000-000000000008','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','ParentVis','2022-01-08'),  -- RLS: parent pozitif
  ('59401000-0000-0000-0000-000000000009','59101010-1010-1010-1010-101010101011','59201000-0000-0000-0000-000000000001','Cocuk59','TekAcik','2022-01-09'),    -- kisit: unique ihlali hedefi
  ('59401000-0000-0000-0000-000000000010','59101010-1010-1010-1010-101010101011',null,                                       'Cocuk59','CheckViol','2022-01-10'); -- kisit: check ihlali + ayni-gun hedefi

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('59401000-0000-0000-0000-000000000021','59101010-1010-1010-1010-101010101012','59201000-0000-0000-0000-000000000004','Cocuk59','OrgB','2022-01-21');

-- parent59 -> ChildParentVis (0008) bağı.
insert into guardians (id, organization_id, full_name, phone) values
  ('59501000-0000-0000-0000-000000000001','59101010-1010-1010-1010-101010101011','Veli59 Parent','05590000001');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact) values
  ('59101010-1010-1010-1010-101010101011','59401000-0000-0000-0000-000000000008','59501000-0000-0000-0000-000000000001','anne',true,true,true);

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 anti-pattern gereği).
-- 8 org-A çocuğu (0002-0009, class_id dolu) + 1 org-B çocuğu (0021) = 9.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[9], 'sigorta#0: fikstur sonrasi class_memberships satir sayisi 9 (8 org-A + 1 org-B, trigger ile dogdu)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','class_memberships','class_memberships tablosu var'); -- 2
select has_column('public','class_memberships','organization_id','class_memberships.organization_id kolonu var'); -- 3
select has_column('public','class_memberships','id','class_memberships.id kolonu var'); -- 4
select has_column('public','class_memberships','child_id','class_memberships.child_id kolonu var'); -- 5
select has_column('public','class_memberships','class_id','class_memberships.class_id kolonu var'); -- 6
select has_column('public','class_memberships','started_on','class_memberships.started_on kolonu var'); -- 7
select has_column('public','class_memberships','ended_on','class_memberships.ended_on kolonu var'); -- 8
select has_column('public','class_memberships','created_at','class_memberships.created_at kolonu var'); -- 9
select has_column('public','class_memberships','created_by','class_memberships.created_by kolonu var'); -- 10
select ok(
  exists(select 1 from pg_indexes where schemaname='public' and tablename='class_memberships'
          and indexname='class_memberships_tek_acik_idx'),
  'Yapi: class_memberships_tek_acik_idx (kismi unique, child_id where ended_on is null) var'); -- 11
select ok(
  exists(
    select 1 from pg_constraint c join pg_class t on t.oid = c.conrelid
    where t.relname = 'class_memberships' and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%ended_on%>=%started_on%'
  ),
  'Yapi: ended_on >= started_on CHECK kisiti var'); -- 12
select ok(
  exists(
    select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where c.relname = 'children' and t.tgname = 'sync_class_membership_trg'
      and t.tgtype & 2 = 0
  ),
  'Yapi: children.sync_class_membership_trg AFTER trigger olarak var'); -- 13
select ok(
  exists(select 1 from pg_constraint where conname='classes_organization_id_id_key' and contype='u'),
  'Yapi: classes (organization_id, id) UNIQUE kisiti var'); -- 14
select ok(
  exists(select 1 from pg_constraint where conname='children_organization_id_id_key' and contype='u'),
  'Yapi: children (organization_id, id) UNIQUE kisiti var'); -- 15
select ok(
  exists(select 1 from pg_constraint where conname='class_memberships_organization_id_child_id_fkey' and contype='f'),
  'Yapi: class_memberships bilesik FK (organization_id, child_id) -> children var'); -- 16
select ok(
  exists(select 1 from pg_constraint where conname='class_memberships_organization_id_class_id_fkey' and contype='f'),
  'Yapi: class_memberships bilesik FK (organization_id, class_id) -> classes var'); -- 17

-- ════════════════════════════════════════════════════════════════════
-- Senaryo 1 — sinifsiz cocuga class_id ata.
-- ════════════════════════════════════════════════════════════════════
update children set class_id = '59201000-0000-0000-0000-000000000001'
  where id = '59401000-0000-0000-0000-000000000001';

select results_eq(
  $$select count(*)::int from class_memberships
     where child_id='59401000-0000-0000-0000-000000000001' and ended_on is null$$,
  array[1], 'senaryo1 (pozitif): sinifsiz cocuga class_id atayinca 1 acik uyelik olusur'); -- 18
select results_eq(
  $$select class_id, started_on from class_memberships
     where child_id='59401000-0000-0000-0000-000000000001' and ended_on is null$$,
  $$values ('59201000-0000-0000-0000-000000000001'::uuid, (now() at time zone 'Europe/Istanbul')::date)$$,
  'senaryo1 (pozitif): class_id dogru + started_on Istanbul-gunu'); -- 19
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[10], 'sigorta: senaryo1 sonrasi toplam satir sayisi 10'); -- 20

-- ════════════════════════════════════════════════════════════════════
-- Senaryo 2 — class_id degistir (SinifA59_1 -> SinifA59_2).
-- ════════════════════════════════════════════════════════════════════
update children set class_id = '59201000-0000-0000-0000-000000000002'
  where id = '59401000-0000-0000-0000-000000000002';

select ok(
  (select ended_on is not null from class_memberships
    where child_id='59401000-0000-0000-0000-000000000002' and class_id='59201000-0000-0000-0000-000000000001'),
  'senaryo2 (negatif): eski satir (SinifA59_1) artik ACIK DEGIL - ended_on doldu'); -- 21
select ok(
  (select ended_on is null from class_memberships
    where child_id='59401000-0000-0000-0000-000000000002' and class_id='59201000-0000-0000-0000-000000000002'),
  'senaryo2 (eslesen pozitif): yeni satir (SinifA59_2) ACIK'); -- 22
select results_eq(
  $$select count(*)::int from class_memberships where child_id='59401000-0000-0000-0000-000000000002'$$,
  array[2], 'senaryo2: cocuk basina toplam 2 satir (sigorta sayimi - kapat+ac cifti)'); -- 23
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[11], 'sigorta: senaryo2 sonrasi toplam satir sayisi 11'); -- 24

-- ════════════════════════════════════════════════════════════════════
-- Senaryo 3 — class_id'yi null'a cek.
-- ════════════════════════════════════════════════════════════════════
update children set class_id = null where id = '59401000-0000-0000-0000-000000000003';

select results_eq(
  $$select count(*)::int from class_memberships
     where child_id='59401000-0000-0000-0000-000000000003' and ended_on is null$$,
  array[0], 'senaryo3 (negatif): class_id null a cekilince acik uyelik KALMADI, YENI satir ACILMADI'); -- 25
select ok(
  (select ended_on is not null from class_memberships where child_id='59401000-0000-0000-0000-000000000003'),
  'senaryo3 (pozitif): kapanan satirin ended_on u dolu'); -- 26
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[11], 'sigorta: senaryo3 sonrasi toplam satir sayisi 11 (degismedi - yeni satir yok)'); -- 27

-- ════════════════════════════════════════════════════════════════════
-- Senaryo 4 — cocugu soft-delete et (deleted_at doldur).
-- ════════════════════════════════════════════════════════════════════
update children set deleted_at = now() where id = '59401000-0000-0000-0000-000000000004';

select ok(
  (select ended_on is not null from class_memberships
    where child_id='59401000-0000-0000-0000-000000000004' and class_id='59201000-0000-0000-0000-000000000001'),
  'senaryo4 (pozitif): cocuk soft-delete edilince acik uyelik KAPANDI'); -- 28
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[11], 'sigorta: senaryo4 sonrasi toplam satir sayisi 11 (degismedi)'); -- 29

-- ════════════════════════════════════════════════════════════════════
-- Senaryo 5 — classes.deleted_at doldur (on_class_soft_delete zinciri).
-- ════════════════════════════════════════════════════════════════════
update classes set deleted_at = now() where id = '59201000-0000-0000-0000-000000000003';

select ok(
  (select class_id is null from children where id = '59401000-0000-0000-0000-000000000005'),
  'senaryo5 (zincir - children): sinif soft-delete SONRASI cocugun class_id si NULL landi'); -- 30
select ok(
  (select ended_on is not null from class_memberships
    where child_id='59401000-0000-0000-0000-000000000005' and class_id='59201000-0000-0000-0000-000000000003'),
  'senaryo5 (zincir - class_memberships, pozitif): uyelik de KAPANDI'); -- 31
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[11], 'sigorta: senaryo5 sonrasi toplam satir sayisi 11 (degismedi)'); -- 32

-- ════════════════════════════════════════════════════════════════════
-- Senaryo 6 — no-op UPDATE (ayni class_id tekrar yazilir). `is distinct
-- from` guard'inin kaniti: mevcut acik satirin id'si DEGISMEMELI.
-- ════════════════════════════════════════════════════════════════════
create temporary table noop_before as
  select id from class_memberships
   where child_id = '59401000-0000-0000-0000-000000000006' and ended_on is null;

update children set class_id = class_id where id = '59401000-0000-0000-0000-000000000006';

select ok(
  (select id from class_memberships
    where child_id='59401000-0000-0000-0000-000000000006' and ended_on is null)
    = (select id from noop_before),
  'senaryo6: no-op guncelleme mevcut acik satiri kapat+ac ETMEDI (AYNI id, is distinct from guard kaniti)'); -- 33
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('59101010-1010-1010-1010-101010101011','59101010-1010-1010-1010-101010101012')$$,
  array[11], 'sigorta: senaryo6 (no-op) sonrasi toplam satir sayisi 11 (degismedi)'); -- 34

-- ════════════════════════════════════════════════════════════════════
-- Kısıt negatifleri (postgres rolünde — RLS/grant devre dışı, yalnız
-- UNIQUE/CHECK kısıtları test edilir) + aynı-gün kapat+aç meşruluğu.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into class_memberships (organization_id, child_id, class_id, started_on)
    values ('59101010-1010-1010-1010-101010101011','59401000-0000-0000-0000-000000000009',
            '59201000-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date)$$,
  '23505', null, 'kisit: ayni child_id icin ikinci acik satirin dogrudan INSERT i reddedilir (class_memberships_tek_acik_idx)'); -- 35

select throws_ok(
  $$insert into class_memberships (organization_id, child_id, class_id, started_on, ended_on)
    values ('59101010-1010-1010-1010-101010101011','59401000-0000-0000-0000-000000000010',
            '59201000-0000-0000-0000-000000000001','2026-06-10','2026-06-01')$$,
  '23514', null, 'kisit: ended_on < started_on CHECK ihlaliyle reddedilir'); -- 36

-- ChildCheckViol (0010) icin SinifA59_2 uzerinde ayni-gun kapat+ac kaydi —
-- teacher59'un sinifi (SinifA59_1) DEGIL, izolasyon sayimlarini bozmaz.
select lives_ok(
  $$insert into class_memberships (organization_id, child_id, class_id, started_on, ended_on)
    values ('59101010-1010-1010-1010-101010101011','59401000-0000-0000-0000-000000000010',
            '59201000-0000-0000-0000-000000000002',
            (now() at time zone 'Europe/Istanbul')::date, (now() at time zone 'Europe/Istanbul')::date)$$,
  'ayni-gun kapat+ac mesrulugu: ended_on = started_on CHECK ihlali degil (lives_ok)'); -- 37

-- Bu noktadan sonra veri sabit: org A59 toplam 11 satir, org B59 1 satir,
-- toplam 12 (yukaridaki lives_ok +1 ekledi).

-- ════════════════════════════════════════════════════════════════════
-- İki-org izolasyon + rol daralması (authenticated rolünde, RLS aktif).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

-- Y5-4b: (38) teacher59 olumsuzu teacher59 üyeliğiyle birlikte silindi.

-- Y5-2: (39) "parent59 YALNIZ kendi çocuğunun satırını görür" iddiası kalktı
-- (class_memberships veli politikası düştü).

select set_config('request.jwt.claims','{"sub":"aaaaaa59-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from class_memberships$$,
  array[11], 'izolasyon (pozitif kontrol): org A59 owner TUM org-A satirlarini (11) gorur'); -- 40

select set_config('request.jwt.claims','{"sub":"dddddd59-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from class_memberships$$,
  array[1], 'izolasyon (negatif): org B59 owner org A59 nin satirlarini GOREMEZ (yalniz kendi 1 satiri)'); -- 41

-- ════════════════════════════════════════════════════════════════════
-- Yazma kilidi — yazma policy'si yok, tablo grant'i yalniz SELECT.
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"aaaaaa59-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into class_memberships (organization_id, child_id, class_id, started_on)
    values ('59101010-1010-1010-1010-101010101011','59401000-0000-0000-0000-000000000007',
            '59201000-0000-0000-0000-000000000001','2026-01-01')$$,
  '42501', null, 'yazma kilidi: authenticated class_memberships a INSERT edemez (yazma policy yok)'); -- 42
select throws_ok(
  $$update class_memberships set ended_on = '2026-01-01' where child_id = '59401000-0000-0000-0000-000000000007'$$,
  '42501', null, 'yazma kilidi: authenticated class_memberships i UPDATE edemez'); -- 43
select throws_ok(
  $$delete from class_memberships where child_id = '59401000-0000-0000-0000-000000000007'$$,
  '42501', null, 'yazma kilidi: authenticated class_memberships tan DELETE edemez'); -- 44
reset role;

-- ════════════════════════════════════════════════════════════════════
-- ACL — anon negatifleri.
-- ════════════════════════════════════════════════════════════════════
select is(has_table_privilege('anon','class_memberships','select'), false,
  'ACL: anon class_memberships a SELECT dahi yapamaz'); -- 45
select is(has_function_privilege('anon','public.transfer_child(uuid,uuid)','execute'), false,
  'ACL: anon transfer_child i cagiramaz'); -- 46

-- ════════════════════════════════════════════════════════════════════
-- Backfill / seed değişmezleri.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(distinct m.child_id)::int from class_memberships m
     join children c on c.id = m.child_id
    where c.organization_id = '90000000-9999-0000-0000-000000000000'
      and c.first_name in ('Elif','Can','Zeynep') and m.ended_on is null$$,
  array[3], 'backfill/seed: Elif+Can+Zeynep in ucunun de 1 er acik uyeligi var (trigger ile dogdu)'); -- 47
select is_empty(
  $$select 1 from class_memberships m join children c on c.id = m.child_id
     where c.organization_id = '90000000-9999-0000-0000-000000000000'
       and c.first_name in ('Elif','Can','Zeynep') and m.ended_on is null
       and m.class_id is distinct from c.class_id$$,
  'backfill/seed: Elif+Can+Zeynep icin class_id class_memberships ile children arasinda UYUSMAYAN YOK'); -- 48
select is_empty(
  $$select c.id from children c
     where c.class_id is not null and c.deleted_at is null
       and not exists (
         select 1 from class_memberships m where m.child_id = c.id and m.ended_on is null
       )$$,
  'degismez: class_id dolu + canli HER cocugun acik uyeligi var (backfill+trigger birlesik degismezi)'); -- 49

select * from finish();
rollback;
