-- Y4-2 (Görüşme Notları) — guardian_meeting_notes tablosu + save_guardian_meeting_note /
-- delete_guardian_meeting_note pgTAP. Kaynak: koşu kartı
-- docs/superpowers/plans/y4-kartlar/y4-2-gorusme-notlari.md ("Paketler arası arayüz" + "P1").
-- Migration: 20261118100000_y4_gorusme_notlari.sql.
-- İskelet / üslup emsali: 32_medication_logs.sql (iki okul + rol negatifleri),
-- 80_g30_bildirim_sayaclari.sql (kampüs fikstürü; Y5-4'ten beri kampüs-hesap eşlemesi yok).
--
-- UUID öneki (dosya no 145): okul A 14500000-…-00000000000a, okul B …00000000000b.
-- Kullanıcılar: a1450000… owner A · b1450000… admin A (Y5-4: okulun iki kampüsünü de görür) ·
-- f1450000… owner B (izolasyon hedefi). Y5-4b: c1450000… teacher, d1450000… accounting,
-- e1450000… parent hesapları ve üyelikleri ile çocuk A1'in veli fikstürü kalktı.
-- Kampüsler: okul A'da A-1 ve A-2 (organizations tetikleyicisinin açtığı varsayılan kampüse
-- ek olarak; çocuklara location_id AÇIKÇA verilir), okul B'de B-1.
-- Çocuklar: A1 (A-1) · A2 (A-1, cascade hedefi) · A3 (A-1, SİLİNMİŞ) · A4 (A-2) · B1 (okul B).
--
-- K4 (sahte-yeşil) kuralı: her negatifin aynı dosyada pozitif ikizi vardır (başka okul ↔ kendi okul; 2 001 karakter ↔ 2 000 karakter; RLS 0
-- satır ↔ owner / owner B pozitif sayımları; cascade sonrası 0 ↔ cascade öncesi 1).

begin;
create extension if not exists pgtap with schema extensions;
select plan(38); -- Y5-4b: 47→38 — 6–8 (RLS) ve 32–37 (rol negatifleri) teacher / accounting / parent iddiaları ile üç rol dışı üyelik kalktı

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','a1450000-0000-0000-0000-000000000001','authenticated','authenticated','owner-a145@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','b1450000-0000-0000-0000-000000000001','authenticated','authenticated','admin-a145@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','f1450000-0000-0000-0000-000000000001','authenticated','authenticated','owner-b145@test.local', now());

insert into organizations (id, name, slug) values
  ('14500000-0000-0000-0000-00000000000a','Okul A145','okul-a145-test'),
  ('14500000-0000-0000-0000-00000000000b','Okul B145','okul-b145-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('14500000-0000-0000-0000-00000000000a','a1450000-0000-0000-0000-000000000001','owner','active'),
  ('14500000-0000-0000-0000-00000000000a','b1450000-0000-0000-0000-000000000001','admin','active'),
  ('14500000-0000-0000-0000-00000000000b','f1450000-0000-0000-0000-000000000001','owner','active');

insert into locations (id, organization_id, name, is_active) values
  ('14501000-0000-0000-0000-000000000001','14500000-0000-0000-0000-00000000000a','A145 Kampus 1', true),
  ('14501000-0000-0000-0000-000000000002','14500000-0000-0000-0000-00000000000a','A145 Kampus 2', true),
  ('14501000-0000-0000-0000-000000000003','14500000-0000-0000-0000-00000000000b','B145 Kampus 1', true);

-- Y5-4: kampüs-hesap eşlemesi (user_locations) kalktı; current_location_ids owner ve admin'e
-- okulun her kampüsünü döner, öğretmen / muhasebe / veliye boş küme. Rol negatifleri rol
-- kapısından düşer.

insert into children (id, organization_id, location_id, first_name, last_name, birth_date, status) values
  ('14502000-0000-0000-0000-000000000001','14500000-0000-0000-0000-00000000000a','14501000-0000-0000-0000-000000000001','Cocuk145','Bir','2022-01-01','active'),
  ('14502000-0000-0000-0000-000000000002','14500000-0000-0000-0000-00000000000a','14501000-0000-0000-0000-000000000001','Cocuk145','Iki','2022-02-02','active'),
  ('14502000-0000-0000-0000-000000000003','14500000-0000-0000-0000-00000000000a','14501000-0000-0000-0000-000000000001','Cocuk145','Uc','2022-03-03','active'),
  ('14502000-0000-0000-0000-000000000004','14500000-0000-0000-0000-00000000000a','14501000-0000-0000-0000-000000000002','Cocuk145','Dort','2022-04-04','active'),
  ('14502000-0000-0000-0000-000000000005','14500000-0000-0000-0000-00000000000b','14501000-0000-0000-0000-000000000003','Cocuk145','Bes','2022-05-05','active');
update children set deleted_at = now() where id = '14502000-0000-0000-0000-000000000003';

-- Not fikstürü (postgres olarak — tabloya doğrudan yazma hakkı yalnız sahibindedir). location_id
-- VERİLMEZ: set_location_id_default tetikleyicisi çocuktan türetir (assert 2 bunu ölçer).
--   N1 (A1, A-1) güncelleme / silme hedefi · N2 (A1, A-1; rol negatifleri Y5-4b'de kalktı,
--   sayımlar için durur) ·
--   N3 (A2, A-1) cascade hedefi · N4 (A4, A-2) admin'in silme hedefi (29) · NB (B1) başka okul.
insert into guardian_meeting_notes (id, organization_id, child_id, meeting_date, channel, summary, created_by) values
  ('14504000-0000-0000-0000-000000000001','14500000-0000-0000-0000-00000000000a','14502000-0000-0000-0000-000000000001','2026-11-01','telefon','Fikstur N1','a1450000-0000-0000-0000-000000000001'),
  ('14504000-0000-0000-0000-000000000002','14500000-0000-0000-0000-00000000000a','14502000-0000-0000-0000-000000000001','2026-11-02','yuz_yuze','Fikstur N2','a1450000-0000-0000-0000-000000000001'),
  ('14504000-0000-0000-0000-000000000003','14500000-0000-0000-0000-00000000000a','14502000-0000-0000-0000-000000000002','2026-11-03','whatsapp','Fikstur N3','a1450000-0000-0000-0000-000000000001'),
  ('14504000-0000-0000-0000-000000000004','14500000-0000-0000-0000-00000000000a','14502000-0000-0000-0000-000000000004','2026-11-04','diger','Fikstur N4','a1450000-0000-0000-0000-000000000001'),
  ('14504000-0000-0000-0000-000000000005','14500000-0000-0000-0000-00000000000b','14502000-0000-0000-0000-000000000005','2026-11-05','telefon','Fikstur NB','f1450000-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- A — Şema: RLS açık, tetikleyici kampüsü doldurdu
-- ════════════════════════════════════════════════════════════════════

select ok(
  (select relrowsecurity from pg_class where oid = 'public.guardian_meeting_notes'::regclass),
  'guardian_meeting_notes: RLS ACIK');                                                                     -- 1

select is(
  (select array_agg(location_id order by id)::text from guardian_meeting_notes
    where id in ('14504000-0000-0000-0000-000000000001','14504000-0000-0000-0000-000000000004')),
  '{14501000-0000-0000-0000-000000000001,14501000-0000-0000-0000-000000000002}',
  'set_location_id_default: location_id cocugun kampusunden turetildi (N1 -> A-1, N4 -> A-2)');            -- 2

-- ════════════════════════════════════════════════════════════════════
-- B — RLS okuma (yalnız fikstür, yazmalardan ÖNCE)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from guardian_meeting_notes), 4,
  'RLS owner A: kendi okulunun 4 notunu gorur (iki kampus)');                                              -- 3
select is((select count(*)::int from guardian_meeting_notes where organization_id = '14500000-0000-0000-0000-00000000000b'), 0,
  'RLS owner A: okul B notunu GORMEZ');                                                                    -- 4
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from guardian_meeting_notes), 4,
  'RLS admin A: kendi okulunun 4 notunu gorur (Y5-4: iki kampus, A-2 notu N4 dahil)');                    -- 5
reset role;

-- 6 (teacher), 7 (accounting), 8 (parent) RLS 0 satır iddiaları Y5-4b'de rol dışı üyeliklerle
-- birlikte kalktı (numaralar boş kalır).

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from guardian_meeting_notes), 1,
  'RLS owner B: yalniz kendi okulunun 1 notunu gorur (izolasyonun pozitif ikizi)');                         -- 9
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C — Doğrudan DML grant düzeyinde reddedilir (yalnız RPC)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into guardian_meeting_notes (organization_id, child_id, meeting_date, channel, summary, created_by)
    values ('14500000-0000-0000-0000-00000000000a','14502000-0000-0000-0000-000000000001','2026-11-10','telefon','x','a1450000-0000-0000-0000-000000000001')$$,
  '42501', 'permission denied for table guardian_meeting_notes',
  'dogrudan INSERT: owner bile grant duzeyinde reddedilir');                                               -- 10
select throws_ok(
  $$update guardian_meeting_notes set summary = 'x' where id = '14504000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table guardian_meeting_notes',
  'dogrudan UPDATE: grant duzeyinde reddedilir');                                                          -- 11
select throws_ok(
  $$delete from guardian_meeting_notes where id = '14504000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table guardian_meeting_notes',
  'dogrudan DELETE: grant duzeyinde reddedilir');                                                          -- 12
reset role;

set local role anon;
select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid, '{}'::jsonb)$$,
  '42501', 'permission denied for function save_guardian_meeting_note',
  'anon: save_guardian_meeting_note EXECUTE yok');                                                         -- 13
select throws_ok(
  $$select public.delete_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid, '14504000-0000-0000-0000-000000000001'::uuid)$$,
  '42501', 'permission denied for function delete_guardian_meeting_note',
  'anon: delete_guardian_meeting_note EXECUTE yok');                                                       -- 14
reset role;

select ok(
  has_function_privilege('authenticated', 'public.save_guardian_meeting_note(uuid,jsonb)', 'execute')
  and has_function_privilege('authenticated', 'public.delete_guardian_meeting_note(uuid,uuid)', 'execute'),
  'authenticated: iki RPC de EXECUTE VAR (anon negatiflerinin pozitif ikizi)');                            -- 15

-- ════════════════════════════════════════════════════════════════════
-- D — owner: kaydet / güncelle / takip / sil + audit
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-10","channel":"telefon","summary":"  Owner yeni not  ","follow_up_date":"2026-11-20"}'::jsonb),
  null, 'owner: yeni not kaydeder, uuid doner');                                                           -- 16
reset role;

select is(
  (select count(*)::int from guardian_meeting_notes
    where summary = 'Owner yeni not' and created_by = 'a1450000-0000-0000-0000-000000000001'
      and location_id = '14501000-0000-0000-0000-000000000001' and channel = 'telefon'
      and meeting_date = '2026-11-10' and follow_up_date = '2026-11-20' and follow_up_done_at is null),
  1, 'owner kaydi: satir dogru (ozet kirpilmis, created_by cagiran, kampus tetikleyiciden, takip acik)');  -- 17

select is(
  (select count(*)::int from audit_log a join guardian_meeting_notes n on n.id = a.entity_id
    where a.action = 'meeting_note.saved' and a.entity_type = 'meeting_note'
      and a.organization_id = '14500000-0000-0000-0000-00000000000a'
      and a.actor_id = 'a1450000-0000-0000-0000-000000000001'
      and n.summary = 'Owner yeni not'
      and a.diff = '{"child_id":"14502000-0000-0000-0000-000000000001"}'::jsonb),
  1, 'owner kaydi: audit meeting_note.saved, entity_id = not, diff YALNIZ child_id (ozet YOK)');            -- 18

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"id":"14504000-0000-0000-0000-000000000001","child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-01","channel":"whatsapp","summary":"Guncel N1","follow_up_date":"2026-11-05","follow_up_done":true}'::jsonb),
  '14504000-0000-0000-0000-000000000001'::uuid, 'owner: N1i gunceller, ayni id doner');                    -- 19
reset role;

select is(
  (select count(*)::int from guardian_meeting_notes
    where id = '14504000-0000-0000-0000-000000000001' and summary = 'Guncel N1' and channel = 'whatsapp'
      and follow_up_date = '2026-11-05' and follow_up_done_at is not null
      and created_by = 'a1450000-0000-0000-0000-000000000001'),
  1, 'owner guncelleme: alanlar yazildi, follow_up_done=true -> follow_up_done_at dolu');                  -- 20

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"id":"14504000-0000-0000-0000-000000000001","child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-01","channel":"whatsapp","summary":"Guncel N1","follow_up_date":"2026-11-05","follow_up_done":false}'::jsonb)$$,
  'owner: takibi geri acar (follow_up_done=false)');                                                       -- 21
reset role;

select is(
  (select follow_up_done_at from guardian_meeting_notes where id = '14504000-0000-0000-0000-000000000001'),
  null, 'follow_up_done=false -> follow_up_done_at bos');                                                  -- 22

select is(
  (select count(*)::int from audit_log
    where action = 'meeting_note.saved' and entity_id = '14504000-0000-0000-0000-000000000001'
      and diff = '{"child_id":"14502000-0000-0000-0000-000000000001"}'::jsonb),
  2, 'owner guncellemeleri: N1 icin iki meeting_note.saved satiri');                                       -- 23

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.delete_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid, '14504000-0000-0000-0000-000000000001'::uuid)$$,
  'owner: N1i siler');                                                                                     -- 24
reset role;

select is(
  (select count(*)::int from guardian_meeting_notes where id = '14504000-0000-0000-0000-000000000001'),
  0, 'owner silme: N1 kalici olarak gitti');                                                               -- 25

select is(
  (select count(*)::int from audit_log
    where action = 'meeting_note.deleted' and entity_type = 'meeting_note'
      and entity_id = '14504000-0000-0000-0000-000000000001'
      and actor_id = 'a1450000-0000-0000-0000-000000000001'
      and diff = '{"child_id":"14502000-0000-0000-0000-000000000001"}'::jsonb),
  1, 'owner silme: audit meeting_note.deleted, diff YALNIZ child_id');                                     -- 26

-- ════════════════════════════════════════════════════════════════════
-- E — admin: okulun her iki kampüsünde kaydeder ve siler (Y5-4: kampüs-hesap eşlemesi kalktı;
-- eski "A-2'de yetkisiz" negatifleri (28) ve (29) pozitife çevrildi)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-11","channel":"yuz_yuze","summary":"Admin notu"}'::jsonb),
  null, 'admin: kendi kampusundeki cocuk icin not kaydeder');                                              -- 27
select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
  '{"child_id":"14502000-0000-0000-0000-000000000004","meeting_date":"2026-11-11","channel":"telefon","summary":"Admin A-2 notu"}'::jsonb);
select ok(exists (select 1 from guardian_meeting_notes
    where summary = 'Admin A-2 notu' and created_by = 'b1450000-0000-0000-0000-000000000001'
      and location_id = '14501000-0000-0000-0000-000000000002'),
  'admin: A-2 kampusundeki cocuk icin de kaydeder (Y5-4: butun kampusler; satir A-2 kampusunde)');         -- 28
select public.delete_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid, '14504000-0000-0000-0000-000000000004'::uuid);
reset role;
select ok(
  not exists (select 1 from guardian_meeting_notes where id = '14504000-0000-0000-0000-000000000004')
  and exists (select 1 from audit_log
    where action = 'meeting_note.deleted' and entity_id = '14504000-0000-0000-0000-000000000004'
      and actor_id = 'b1450000-0000-0000-0000-000000000001'),
  'admin: A-2 kampusundeki notu (N4) siler (Y5-4: butun kampusler; satir gitti + audit)');                  -- 29

select is(
  (select count(*)::int from guardian_meeting_notes
    where summary = 'Admin notu' and created_by = 'b1450000-0000-0000-0000-000000000001' and follow_up_date is null),
  1, 'admin kaydi: satir yazildi (takip gunu bos)');                                                       -- 30

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000004","meeting_date":"2026-11-11","channel":"telefon","summary":"Owner A-2 notu"}'::jsonb),
  null, 'owner: A-2 kampusundeki cocuk icin kaydeder (admin kampus negatifinin pozitif ikizi)');           -- 31
reset role;

-- ════════════════════════════════════════════════════════════════════
-- F — Rol negatifleri (teacher / accounting / parent, 32–37): Y5-4b'de rol dışı üyeliklerle
-- birlikte kalktı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- G — Başka okul, silinmiş çocuk, bulunamayan not (owner A)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1450000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000005","meeting_date":"2026-11-12","channel":"telefon","summary":"Baska okul"}'::jsonb)$$,
  'P0001', 'yetkisiz', 'owner A: okul Bnin cocugu -> yetkisiz');                                           -- 38
select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000003","meeting_date":"2026-11-12","channel":"telefon","summary":"Silinmis"}'::jsonb)$$,
  'P0001', 'yetkisiz', 'owner A: silinmis cocuk -> yetkisiz');                                             -- 39
select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"id":"14504000-0000-0000-0000-000000000005","child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-12","channel":"telefon","summary":"Baska okulun notu"}'::jsonb)$$,
  'P0001', 'bulunamadi', 'owner A: okul Bnin notunu (NB) guncelleyemez -> bulunamadi');                    -- 40
select throws_ok(
  $$select public.delete_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid, '14504000-0000-0000-0000-000000000005'::uuid)$$,
  'P0001', 'bulunamadi', 'owner A: okul Bnin notunu (NB) silemez -> bulunamadi');                          -- 41

-- ════════════════════════════════════════════════════════════════════
-- H — Geçersiz girdi (owner A)
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-12","channel":"sms","summary":"Gecersiz kanal"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'gecersiz kanal (sms) -> gecersiz_girdi');                                    -- 42
select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"2026-11-12","channel":"telefon","summary":"   "}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'bos ozet (yalniz bosluk) -> gecersiz_girdi');                                -- 43
select throws_ok(
  format($f$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    jsonb_build_object('child_id','14502000-0000-0000-0000-000000000001','meeting_date','2026-11-12','channel','telefon','summary',%L))$f$,
    repeat('a', 2001)),
  'P0001', 'gecersiz_girdi', '2 001 karakter ozet -> gecersiz_girdi');                                     -- 44
select lives_ok(
  format($f$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    jsonb_build_object('child_id','14502000-0000-0000-0000-000000000001','meeting_date','2026-11-12','channel','telefon','summary',%L))$f$,
    repeat('a', 2000)),
  '2 000 karakter ozet kabul edilir (ust sinirin pozitif ikizi)');                                        -- 45
select throws_ok(
  $$select public.save_guardian_meeting_note('14500000-0000-0000-0000-00000000000a'::uuid,
    '{"child_id":"14502000-0000-0000-0000-000000000001","meeting_date":"11/12/abc","channel":"telefon","summary":"Bozuk tarih"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'bozuk tarih -> gecersiz_girdi (ham 22007 sizmaz)');                         -- 46
reset role;

-- ════════════════════════════════════════════════════════════════════
-- I — Çocuk silinince notları da gider (on delete cascade)
-- ════════════════════════════════════════════════════════════════════

delete from children where id = '14502000-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from guardian_meeting_notes where id = '14504000-0000-0000-0000-000000000003'),
  0, 'cascade: cocuk A2 silinince N3 de gitti (N3 kurulumda vardi, assert 3/5 sayimlarina dahil)');       -- 47

select * from finish();
rollback;
