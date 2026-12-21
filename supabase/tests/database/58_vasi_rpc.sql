-- G22 Faz 2 — RPC katmanı testleri: upsert_child_with_guardians (vasi/veli
-- yeni alanlar) + enroll_application (başvurudan veli bağı) + save_attendance
-- (picked_up_by_contact). Kaynak: G22 Faz 2 görev kartı (Opus). İskelet:
-- 55_driver_rpc.sql (ACL kilidi + iki-org fikstürü), 57_vasi_veli.sql
-- (deferred trigger / `set constraints ... immediate` kalıbı), 09_children.sql
-- (upsert_child_with_guardians çağrı biçimi), 18_kura_islem.sql/49_lokasyon_
-- yetki.sql (enroll_application fikstürü — placed başvuru + approved kura).
--
-- ÖNEMLİ (KIRMIZI ÖNCELİK doğrulaması — Faz 1 Opus Kritik 1 + Önemli 2):
-- check_guardian_invariants_trg DEFERRABLE INITIALLY DEFERRED olduğundan bu
-- dosyanın `begin;...rollback;` sarmalı İÇİNDE varsayılan olarak yalnız
-- COMMIT anında tetiklenir — HİÇ COMMIT olmadığından RPC-üzerinden yazılan
-- HER senaryo, invariant'ı gerçekten sınamak için `set constraints
-- check_guardian_invariants_trg immediate;` ile açıkça COMMIT-öncesi
-- denetime zorlanır (57_vasi_veli.sql kalıbı AYNEN). Bu, invariant'ın
-- yazarlara karşı TEK gerçek regresyon sinyalidir.
--
-- Fikstür: org A58 (owner, trial/trialing abonelik, TEK lokasyon — otomatik)
-- + org B58 (owner, çapraz-org FK negatifi hedefi). Çoğu upsert senaryosu
-- CREATE modunda (child_id verilmez) — RPC kendi çocuğunu yaratır, ayrı bir
-- children fikstürüne gerek YOK. save_attendance için 2 çocuk + 4 child_
-- contacts + 1 guardian bağı; enroll_application için 2 başvuru (biri
-- kardeş-dedup hedefi, biri guardian_name/phone boş) + 1 onaylı kura.

begin;
create extension if not exists pgtap with schema extensions;
select plan(64);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa58-0000-0000-0000-000000000001','authenticated','authenticated','owner-a58@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc58-0000-0000-0000-000000000001','authenticated','authenticated','owner-b58@test.local', now());

insert into organizations (id, name, slug) values
  ('58101010-1010-1010-1010-101010101011','Okul A58','okul-a58-test'),
  ('58101010-1010-1010-1010-101010101012','Okul B58','okul-b58-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('58101010-1010-1010-1010-101010101011','aaaaaa58-0000-0000-0000-000000000001','owner','active'),
  ('58101010-1010-1010-1010-101010101012','cccccc58-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('58601000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','Kayit58','2050-2051'),
  ('58602000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','Yoklama58','2050-2051');

-- save_attendance fikstürü: 2 çocuk + 1 guardian bağı (can_pickup) + 4 contact.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('58402000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','58602000-0000-0000-0000-000000000001','Cocuk58','Att1','2022-01-01','active'),
  ('58402000-0000-0000-0000-000000000002','58101010-1010-1010-1010-101010101011','58602000-0000-0000-0000-000000000001','Cocuk58','Att2','2022-01-02','active');

insert into guardians (id, organization_id, full_name, phone) values
  ('58502000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','VeliAtt58','05580000099'),
  ('58503000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','Existing Veli 58','0558 111 11 11');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_legal_representative) values
  ('58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000001','58502000-0000-0000-0000-000000000001','anne',true,true,true);

insert into child_contacts (id, organization_id, child_id, name, relationship, phone, can_pickup, status) values
  ('58702000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000001','Kisi58 Onayli','teyze','05580000101',true,'approved'),
  ('58702000-0000-0000-0000-000000000002','58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000001','Kisi58 Bekleyen','teyze','05580000102',true,'pending'),
  ('58702000-0000-0000-0000-000000000003','58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000001','Kisi58 Yetkisiz','teyze','05580000103',false,'approved'),
  ('58702000-0000-0000-0000-000000000004','58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000002','Kisi58 BaskaCocuk','teyze','05580000104',true,'approved'),
  ('58702000-0000-0000-0000-000000000005','58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000002','Kisi58 SilmeKorumasi','hala','05580000105',true,'approved');

-- delete_child_contact silme-korumasi fikstürü (fix/mini-görev): contact 0005
-- BİR attendance kaydında (dün, çakışma önlemek için current_date DEĞİL)
-- picked_up_by_contact ile referans veriliyor — doğrudan insert (RPC
-- ÜZERİNDEN DEĞİL, section F'nin kendi senaryolarından BAĞIMSIZ).
insert into attendance (organization_id, child_id, class_id, date, status, picked_up_by_contact, recorded_by) values
  ('58101010-1010-1010-1010-101010101011','58402000-0000-0000-0000-000000000002','58602000-0000-0000-0000-000000000001',
   current_date - 1,'present','58702000-0000-0000-0000-000000000005','aaaaaa58-0000-0000-0000-000000000001');

-- enroll_application fikstürü: dedup hedefi (aynı normalize telefon) + bağsız
-- hedef (guardian_name/phone boş) — TEK onaylı kura, iki lottery_results.
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status) values
  ('58801000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','2050-2051','Basvuru58','Dedup','2024-01-01','Existing Veli 58','0558-111-11-11','placed'),
  ('58801000-0000-0000-0000-000000000002','58101010-1010-1010-1010-101010101011','2050-2051','Basvuru58','Bagsiz','2024-01-02','','','placed');

insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('58901000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','2050-2051','Kayit Onay 58',10,'approved','aaaaaa58-0000-0000-0000-000000000001');

-- G41 Görev 2 (20260829110000): lottery_results üç yeni NOT NULL kolon aldı
-- (age_group_key/candidate_no/placement_kind) — v1 backfill sabitleriyle
-- (age_group_key='v1', candidate_no=rank, placement_kind='kura') dolduruldu;
-- bu dosyanın kendi davranışı DEĞİŞMEDİ.
insert into lottery_results (id, organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('58902000-0000-0000-0000-000000000001','58101010-1010-1010-1010-101010101011','58901000-0000-0000-0000-000000000001','58801000-0000-0000-0000-000000000001','placed',1,'v1',1,'kura'),
  ('58902000-0000-0000-0000-000000000002','58101010-1010-1010-1010-101010101011','58901000-0000-0000-0000-000000000001','58801000-0000-0000-0000-000000000002','placed',2,'v1',2,'kura');

select has_function('public','upsert_child_with_guardians', array['jsonb'], 'upsert_child_with_guardians fonksiyonu var'); -- 1
select has_function('public','enroll_application', array['jsonb'], 'enroll_application fonksiyonu var');                   -- 2
select has_function('public','save_attendance', array['jsonb'], 'save_attendance fonksiyonu var');                         -- 3

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa58-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- A. upsert_child_with_guardians — girdi kapıları.
-- ════════════════════════════════════════════════════════════════════

-- A1: vasi öğede mahkeme üçlüsü EKSİK -> gecersiz_girdi.
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Vasi58','last_name','Eksik','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','Vasi Kisi58','phone','05580000001','relation','vasi','is_primary',true,'is_legal_representative',true)
      )
    ))$$,
  'P0001','gecersiz_girdi','upsert: relation=vasi + mahkeme uclusu EKSIK -> gecersiz_girdi'); -- 4

-- A2: hiçbir guardian is_legal_representative=true değil -> gecersiz_girdi.
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Legal58','last_name','Sifir','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','V158','phone','05580000002','relation','anne','is_primary',true)
      )
    ))$$,
  'P0001','gecersiz_girdi','upsert: yasal-temsilci sayisi 0 -> gecersiz_girdi'); -- 5

-- A3: emergency_priority=0 -> gecersiz_girdi.
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Acil58','last_name','Sifir','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','V258','phone','05580000004','relation','anne','is_primary',true,'is_legal_representative',true,'emergency_priority',0)
      )
    ))$$,
  'P0001','gecersiz_girdi','upsert: emergency_priority=0 -> gecersiz_girdi'); -- 6

-- A4/A5 (fix turu 1 — Opus Minor 3): mükerrer guardian — aynı guardian_id
-- veya aynı normalize telefon iki öğede -> gecersiz_girdi (item-sayısı
-- kapısını atlatıp yazma döngüsünde "son yazan kazanır" ile primary/legal
-- bitini kaybettirebilecek payload'lar yazmadan ÖNCE reddedilir).
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Mukerrer58','last_name','GuardianId','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('guardian_id','a1a1a1a1-0000-0000-0000-000000000001','full_name','X58','phone','05580000777','relation','anne','is_primary',true,'is_legal_representative',true),
        jsonb_build_object('guardian_id','a1a1a1a1-0000-0000-0000-000000000001','full_name','Y58','phone','05580000778','relation','baba','is_primary',false,'is_legal_representative',false)
      )
    ))$$,
  'P0001','gecersiz_girdi','upsert: mukerrer AYNI guardian_id iki ogede -> gecersiz_girdi'); -- 7

select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Mukerrer58','last_name','Telefon','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','MukerrerA58','phone','0558-0000-779','relation','anne','is_primary',true,'is_legal_representative',true),
        jsonb_build_object('full_name','MukerrerB58','phone','05580000779','relation','baba','is_primary',false,'is_legal_representative',false)
      )
    ))$$,
  'P0001','gecersiz_girdi','upsert: mukerrer AYNI normalize telefon iki ogede -> gecersiz_girdi'); -- 8

-- A6-A10 (fix turu 1 — Opus Minor 5): doğrulama-sınırı testleri — HER BİRİ
-- clean gecersiz_girdi (ham 22007/22008 veya baska bir postgres hatasi
-- SIZMAZ).
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Tarih58','last_name','Gecersiz','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','VasiTarih58','phone','05580000008','relation','vasi','is_primary',true,'is_legal_representative',true,
          'court_decision_date','2026-13-45','court_decision_no','2026/58-T','court_name','Test Mahkemesi')
      )
    ))$$,
  'P0001','gecersiz_girdi','upsert: gecersiz court_decision_date metni -> gecersiz_girdi (ham 22008 sizdirmaz)'); -- 9

select throws_ok(
  format($$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Not58','last_name','Uzun','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','NotUzun58','phone','05580000009','relation','anne','is_primary',true,'is_legal_representative',true,'notes',%L)
      )
    ))$$, repeat('a', 501)),
  'P0001','gecersiz_girdi','upsert: 501 karakterlik notes -> gecersiz_girdi'); -- 10

select throws_ok(
  format($$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','Adres58','last_name','Uzun','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','AdresUzun58','phone','05580000010','relation','anne','is_primary',true,'is_legal_representative',true,'address',%L)
      )
    ))$$, repeat('a', 301)),
  'P0001','gecersiz_girdi','upsert: 301 karakterlik address -> gecersiz_girdi'); -- 11

select throws_ok(
  format($$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','MahkemeNo58','last_name','Uzun','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','VasiNo58','phone','05580000011','relation','vasi','is_primary',true,'is_legal_representative',true,
          'court_decision_date','2026-01-01','court_decision_no',%L,'court_name','Test Mahkemesi')
      )
    ))$$, repeat('9', 61)),
  'P0001','gecersiz_girdi','upsert: 61 karakterlik court_decision_no -> gecersiz_girdi'); -- 12

select throws_ok(
  format($$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child', jsonb_build_object('first_name','MahkemeAd58','last_name','Uzun','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('full_name','VasiAd58','phone','05580000012','relation','vasi','is_primary',true,'is_legal_representative',true,
          'court_decision_date','2026-01-01','court_decision_no','2026/58-N','court_name',%L)
      )
    ))$$, repeat('a', 121)),
  'P0001','gecersiz_girdi','upsert: 121 karakterlik court_name -> gecersiz_girdi'); -- 13

-- ════════════════════════════════════════════════════════════════════
-- B. upsert_child_with_guardians — mutlu yol: babaanne + adres + 4 yeni kolon.
-- ════════════════════════════════════════════════════════════════════
create temporary table u3_res as
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','58101010-1010-1010-1010-101010101011',
  'child', jsonb_build_object('first_name','Baba58','last_name','Anne','birth_date','2022-01-01'),
  'guardians', jsonb_build_array(
    jsonb_build_object('full_name','Babaanne58','phone','05580000003','relation','babaanne',
      'is_primary',true,'is_legal_representative',true,'receives_notifications',false,
      'emergency_priority',2,'notes','Ozel not 58','address','Adres Sokak 58 No:1')
  )
)) as id;

select ok((select id is not null from u3_res), 'upsert: babaanne + tum yeni alanlarla create basarili'); -- 14
select results_eq(
  $$select cg.relation from child_guardians cg where cg.child_id=(select id from u3_res)$$,
  array['babaanne'::text], 'upsert: relation=babaanne KABUL edildi ve YAZILDI'); -- 15
select results_eq(
  $$select g.address from guardians g join child_guardians cg on cg.guardian_id=g.id where cg.child_id=(select id from u3_res)$$,
  array['Adres Sokak 58 No:1'::text], 'upsert: guardians.address yazildi'); -- 16
select ok(
  (select cg.is_legal_representative and not cg.receives_notifications and cg.emergency_priority=2 and cg.notes='Ozel not 58'
   from child_guardians cg where cg.child_id=(select id from u3_res)),
  'upsert: 4 yeni kolon (is_legal_representative/receives_notifications/emergency_priority/notes) bağa YAZILDI'); -- 17

create temporary table u3_bond as
  select id as child_guardian_id from child_guardians where child_id=(select id from u3_res);
create temporary table u3_guardian as
  select guardian_id from child_guardians where child_id=(select id from u3_res);

-- B2 (fix turu 1 — Opus Important 1, kontrolör ruling'i): guardians
-- PAYLAŞILAN kişi kaydıdır — guardian_id VERİLMİŞ bir öğe 'address'
-- anahtarını taşıyorsa MEVCUT (paylaşılan) guardian satırı güncellenir;
-- anahtar YOKSA mevcut değer KORUNUR (kısmi patch, tam-değiştirme DEĞİL).
select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child_id',(select id::text from u3_res),
      'child', jsonb_build_object('first_name','Baba58','last_name','Anne','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('guardian_id',(select guardian_id::text from u3_guardian),'full_name','Babaanne58','phone','05580000003',
          'relation','babaanne','is_primary',true,'is_legal_representative',true,'address','Yeni Adres 58 No:2')
      )
    ))$$,
  'upsert: guardian_id verilmis oge address ANAHTARI TASIYORSA guncelleme hata firlatmaz'); -- 18
select results_eq(
  $$select address from guardians where id=(select guardian_id from u3_guardian)$$,
  array['Yeni Adres 58 No:2'::text], 'upsert: paylasilan guardian.address GUNCELLENDI (address anahtari vardi)'); -- 19

select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child_id',(select id::text from u3_res),
      'child', jsonb_build_object('first_name','Baba58','last_name','Anne','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('guardian_id',(select guardian_id::text from u3_guardian),'full_name','Babaanne58','phone','05580000003',
          'relation','babaanne','is_primary',true,'is_legal_representative',true)
      )
    ))$$,
  'upsert: address ANAHTARI OLMADAN guncelleme hata firlatmaz'); -- 20
select results_eq(
  $$select address from guardians where id=(select guardian_id from u3_guardian)$$,
  array['Yeni Adres 58 No:2'::text], 'upsert: address anahtari YOKKEN mevcut deger KORUNDU (degismedi)'); -- 21

-- ════════════════════════════════════════════════════════════════════
-- C. upsert_child_with_guardians — vasi mahkeme üçlüsü + document_path
--    korunumu + relation vasi'den çıkınca court_orders satırının silinmesi.
-- ════════════════════════════════════════════════════════════════════
create temporary table u5_res as
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','58101010-1010-1010-1010-101010101011',
  'child', jsonb_build_object('first_name','Vasi58','last_name','Mahkeme','birth_date','2022-01-01'),
  'guardians', jsonb_build_array(
    jsonb_build_object('full_name','VasiKisi58','phone','05580000005','relation','vasi','is_primary',true,'is_legal_representative',true,
      'court_decision_date','2026-02-10','court_decision_no','2026/58','court_name','Istanbul 5. Aile Mahkemesi')
  )
)) as id;

select ok((select id is not null from u5_res), 'upsert: vasi + mahkeme uclusu ile create basarili'); -- 22
select results_eq(
  $$select gco.court_decision_no from guardian_court_orders gco
    join child_guardians cg on cg.id=gco.child_guardian_id
    where cg.child_id=(select id from u5_res)$$,
  array['2026/58'::text], 'upsert: mahkeme uclusu guardian_court_orders''a yazildi'); -- 23

create temporary table u5_guardian as
  select guardian_id from child_guardians where child_id=(select id from u5_res) and relation='vasi';

reset role;
update guardian_court_orders set document_path = 'gizli/mahkeme/58/karar.pdf'
  where child_guardian_id = (select id from child_guardians where child_id=(select id from u5_res) and relation='vasi');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa58-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child_id',(select id::text from u5_res),
      'child', jsonb_build_object('first_name','Vasi58','last_name','Mahkeme','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('guardian_id',(select guardian_id::text from u5_guardian),'full_name','VasiKisi58','phone','05580000005',
          'relation','vasi','is_primary',true,'is_legal_representative',true,
          'court_decision_date','2026-03-01','court_decision_no','2026/58-B','court_name','Istanbul 5. Aile Mahkemesi')
      )
    ))$$,
  'upsert: vasi bagi UPDATE ile mahkeme bilgisi guncellenir (hata firlatmaz)'); -- 24

select results_eq(
  $$select gco.document_path from guardian_court_orders gco
    join child_guardians cg on cg.id=gco.child_guardian_id
    where cg.child_id=(select id from u5_res)$$,
  array['gizli/mahkeme/58/karar.pdf'::text],
  'upsert: document_path upsert ile EZILMEDI (elle yazilan path duruyor)'); -- 25
select results_eq(
  $$select gco.court_decision_no from guardian_court_orders gco
    join child_guardians cg on cg.id=gco.child_guardian_id
    where cg.child_id=(select id from u5_res)$$,
  array['2026/58-B'::text],
  'upsert: court_decision_no GUNCELLENDI (diger uc alan yazilabilir)'); -- 26

select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child_id',(select id::text from u5_res),
      'child', jsonb_build_object('first_name','Vasi58','last_name','Mahkeme','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('guardian_id',(select guardian_id::text from u5_guardian),'full_name','VasiKisi58','phone','05580000005',
          'relation','anne','is_primary',true,'is_legal_representative',true)
      )
    ))$$,
  'upsert: vasi -> anne relation degisimi hata firlatmaz'); -- 27
select is_empty(
  $$select 1 from guardian_court_orders gco
    join child_guardians cg on cg.id=gco.child_guardian_id
    where cg.child_id=(select id from u5_res)$$,
  'upsert: relation vasi DEGILE degisince court_orders satiri SILINDI'); -- 28

-- ════════════════════════════════════════════════════════════════════
-- D. upsert_child_with_guardians — İKİ GEÇİŞ birincil-taşıma.
-- ════════════════════════════════════════════════════════════════════
create temporary table u7_res as
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','58101010-1010-1010-1010-101010101011',
  'child', jsonb_build_object('first_name','Tasima58','last_name','Test','birth_date','2022-01-01'),
  'guardians', jsonb_build_array(
    jsonb_build_object('full_name','TasiA58','phone','05580000006','relation','anne','is_primary',true,'is_legal_representative',true),
    jsonb_build_object('full_name','TasiB58','phone','05580000007','relation','baba','is_primary',false,'is_legal_representative',true)
  )
)) as id;

select ok((select id is not null from u7_res), 'upsert: iki-guardian create basarili (tasima hazirligi)'); -- 29

create temporary table u7_guardians as
  select cg.guardian_id, g.full_name from child_guardians cg join guardians g on g.id=cg.guardian_id
  where cg.child_id=(select id from u7_res);

-- G22 Faz 2 fix dalgası (final denetim Item A — Opus Important bulgusu: bu test
-- AYIRT EDİCİ DEĞİLDİ). Payload sırası eskiden [eski-birincil(false) ÖNCE,
-- yeni-birincil(true) SONRA] idi — döngü öğeleri sırayla yazdığından, satır
-- 307-309'daki ön-temizlik (İKİ GEÇİŞ) hiç OLMASA bile tek-geçiş bir gövde de
-- BU sırada hatasız geçerdi (A önce false'a düşer — zaten tek birincil A
-- olduğundan an be an ikinci bir true asla oluşmaz — sonra B true'ya çıkar).
-- Sıra artık BİLEREK TERSİNE ÇEVRİLDİ — YENİ birincil (B) ÖNCE, ESKİ birincil
-- (A) SONRA: tek-geçiş bir gövdede B'yi true yaparken A HÂLÂ true olduğundan
-- (ön-temizlik yoksa) child_guardians_tek_birincil_idx (IMMEDIATE) o anda
-- 23505 fırlatır. Bu payload sırasıyla testin `lives_ok` beklentisi ancak
-- satır 307-309'un döngüden ÖNCE TÜM mevcut birincilleri false'a çekmesi
-- SAYESİNDE gerçekleşir (B işlenirken A zaten false'tur) — İKİ GEÇİŞ
-- korumasının GERÇEK kanıtı artık budur.
select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'child_id',(select id::text from u7_res),
      'child', jsonb_build_object('first_name','Tasima58','last_name','Test','birth_date','2022-01-01'),
      'guardians', jsonb_build_array(
        jsonb_build_object('guardian_id',(select guardian_id::text from u7_guardians where full_name='TasiB58'),
          'full_name','TasiB58','phone','05580000007','relation','baba','is_primary',true,'is_legal_representative',true),
        jsonb_build_object('guardian_id',(select guardian_id::text from u7_guardians where full_name='TasiA58'),
          'full_name','TasiA58','phone','05580000006','relation','anne','is_primary',false,'is_legal_representative',true)
      )
    ))$$,
  'upsert: birincil A''dan B''ye tam-degistirme (payload YENI-birincil-ONCE sirali) tek-birincil index ihlali OLMADAN gecer — ON-TEMIZLIGIN (satir 307-309) GERCEK kaniti'); -- 30

select results_eq(
  $$select is_primary from child_guardians where child_id=(select id from u7_res)
     and guardian_id=(select guardian_id from u7_guardians where full_name='TasiA58')$$,
  array[false], 'upsert: A''nin is_primary''si false''a dustu'); -- 31
select results_eq(
  $$select is_primary from child_guardians where child_id=(select id from u7_res)
     and guardian_id=(select guardian_id from u7_guardians where full_name='TasiB58')$$,
  array[true], 'upsert: B''nin is_primary''si true''a yukseldi'); -- 32
select lives_ok(
  $$set constraints check_guardian_invariants_trg immediate$$,
  'upsert: birincil tasima SONRASI kume kurali (immediate) ihlalsiz gecer'); -- 33
reset role;

-- ════════════════════════════════════════════════════════════════════
-- E. enroll_application — kardeş-dedup bağ kurulumu + bağsız çocuk.
--    KİP DEĞİŞTİRİLMEDİ (fix turu 1 — Opus Important 2): önceki turda
--    burada `set constraints ... deferred`'e dönülüyordu, bu da section E
--    yazımını (bu dosyanın check_guardian_invariants_trg'e karşı DİĞER TEK
--    child_guardians yazarı) tamamen sinyalsiz bırakıyordu — deferred
--    kipte hiç COMMIT olmadığından (begin;...rollback;) trigger ASLA
--    tetiklenmezdi. Kip artık test 22'den itibaren IMMEDIATE kalıyor:
--    enroll_application HER ZAMAN tek bir INSERT'te is_primary=true +
--    is_legal_representative=true yazdığından (bkz. migration) immediate
--    kipte de sorunsuz geçer — ama artık GERÇEK bir sinyal: kural ihlal
--    edilseydi burada COMMIT beklenmeden HEMEN patlardı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa58-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table e1_res as
select public.enroll_application(jsonb_build_object(
  'organization_id','58101010-1010-1010-1010-101010101011',
  'application_id','58801000-0000-0000-0000-000000000001',
  'class_id','58601000-0000-0000-0000-000000000001'
)) as id;

select ok((select id is not null from e1_res), 'enroll_application: dedup hedefi basariyla kaydedilir, uuid doner'); -- 34
select results_eq(
  $$select cg.guardian_id from child_guardians cg where cg.child_id=(select id from e1_res)$$,
  array['58503000-0000-0000-0000-000000000001'::uuid],
  'enroll_application: ayni telefonlu MEVCUT veli YENIDEN kullanildi (kardes-dedup)'); -- 35
select results_eq(
  $$select cg.relation from child_guardians cg where cg.child_id=(select id from e1_res)$$,
  array['diger'::text], 'enroll_application: bag relation=''diger'' ile kuruldu'); -- 36
select ok(
  (select cg.is_primary and cg.is_legal_representative from child_guardians cg where cg.child_id=(select id from e1_res)),
  'enroll_application: bag is_primary VE is_legal_representative true yazildi'); -- 37

create temporary table e2_res as
select public.enroll_application(jsonb_build_object(
  'organization_id','58101010-1010-1010-1010-101010101011',
  'application_id','58801000-0000-0000-0000-000000000002',
  'class_id','58601000-0000-0000-0000-000000000001'
)) as id;

select ok((select id is not null from e2_res), 'enroll_application: guardian_name/phone bos basvuru hatasiz kaydedilir'); -- 38
select results_eq(
  $$select count(*)::int from child_guardians where child_id=(select id from e2_res)$$,
  array[0], 'enroll_application: guardian_name/phone bos -> cocuk BAGSIZ dogar (hata yok)'); -- 39

-- ════════════════════════════════════════════════════════════════════
-- F. save_attendance — picked_up_by_contact.
-- ════════════════════════════════════════════════════════════════════

-- F1: mutlu yol — onayli+can_pickup contact.
select lives_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000001','status','present',
          'picked_up_by_contact','58702000-0000-0000-0000-000000000001')
      )
    ))$$,
  'save_attendance: onayli+can_pickup contact ile mutlu yol hata firlatmaz'); -- 40
select results_eq(
  $$select picked_up_by_contact::text from attendance
    where child_id='58402000-0000-0000-0000-000000000001' and date=current_date$$,
  array['58702000-0000-0000-0000-000000000001'::text],
  'save_attendance: picked_up_by_contact YAZILDI'); -- 41
select results_eq(
  $$select picked_up_by from attendance where child_id='58402000-0000-0000-0000-000000000001' and date=current_date$$,
  $$values (null::uuid)$$,
  'save_attendance: picked_up_by NULL kaldi (karsit kolon birlikte yazildi)'); -- 42

-- F2: onaysız (pending) contact reddi.
select throws_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000001','status','present',
          'picked_up_by_contact','58702000-0000-0000-0000-000000000002')
      )
    ))$$,
  'P0001','gecersiz_girdi','save_attendance: onaysiz (pending) contact reddedilir'); -- 43

-- F3: can_pickup=false contact reddi.
select throws_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000001','status','present',
          'picked_up_by_contact','58702000-0000-0000-0000-000000000003')
      )
    ))$$,
  'P0001','gecersiz_girdi','save_attendance: can_pickup=false contact reddedilir'); -- 44

-- F4: başka çocuğun contact'ı reddi.
select throws_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000001','status','present',
          'picked_up_by_contact','58702000-0000-0000-0000-000000000004')
      )
    ))$$,
  'P0001','gecersiz_girdi','save_attendance: baska cocugun contact''i reddedilir'); -- 45

-- F5: hem guardian hem contact reddi.
select throws_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000001','status','present',
          'picked_up_by','58502000-0000-0000-0000-000000000001',
          'picked_up_by_contact','58702000-0000-0000-0000-000000000001')
      )
    ))$$,
  'P0001','gecersiz_girdi','save_attendance: hem picked_up_by hem picked_up_by_contact -> gecersiz_girdi'); -- 46

-- F6: contact -> guardian geçişi (Ö2 senaryosu) — eski contact NULL'lanır.
select lives_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000001','status','present',
          'picked_up_by','58502000-0000-0000-0000-000000000001')
      )
    ))$$,
  'save_attendance: contact -> guardian gecisi hata firlatmaz'); -- 47
select results_eq(
  $$select picked_up_by::text from attendance where child_id='58402000-0000-0000-0000-000000000001' and date=current_date$$,
  array['58502000-0000-0000-0000-000000000001'::text],
  'save_attendance: picked_up_by GUNCELLENDI'); -- 48
select results_eq(
  $$select picked_up_by_contact from attendance where child_id='58402000-0000-0000-0000-000000000001' and date=current_date$$,
  $$values (null::uuid)$$,
  'save_attendance: eski picked_up_by_contact NULL''landi (Ö2 senaryosu)'); -- 49

-- F7: contact'sız çağrı geri uyumu (regresyon).
select lives_ok(
  $$select public.save_attendance(jsonb_build_object(
      'organization_id','58101010-1010-1010-1010-101010101011',
      'class_id','58602000-0000-0000-0000-000000000001',
      'date', current_date::text,
      'entries', jsonb_build_array(
        jsonb_build_object('child_id','58402000-0000-0000-0000-000000000002','status','present')
      )
    ))$$,
  'save_attendance: contact anahtari hic gonderilmeden geri-uyumlu calisir (regresyon)'); -- 50
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G. ACL kilidi — üç fonksiyonun HER BİRİ (fix/g09-medya-anon kalıbı AYNEN)
--    + save_attendance'ın INVOKER kaldığı kanıtı.
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('anon','public.upsert_child_with_guardians(jsonb)','execute'),
  false, 'ACL: anon upsert_child_with_guardians cagiramaz'); -- 51
select is(has_function_privilege('service_role','public.upsert_child_with_guardians(jsonb)','execute'),
  true, 'ACL: service_role upsert_child_with_guardians cagirabilir'); -- 52
select is(has_function_privilege('anon','public.enroll_application(jsonb)','execute'),
  false, 'ACL: anon enroll_application cagiramaz'); -- 53
select is(has_function_privilege('service_role','public.enroll_application(jsonb)','execute'),
  true, 'ACL: service_role enroll_application cagirabilir'); -- 54
select is(has_function_privilege('anon','public.save_attendance(jsonb)','execute'),
  false, 'ACL: anon save_attendance cagiramaz'); -- 55
select is(has_function_privilege('service_role','public.save_attendance(jsonb)','execute'),
  true, 'ACL: service_role save_attendance cagirabilir'); -- 56
select is(
  (select prosecdef from pg_proc where proname='save_attendance' and pronamespace='public'::regnamespace),
  false, 'ACL: save_attendance HALA SECURITY INVOKER (prosecdef=false)'); -- 57

-- ════════════════════════════════════════════════════════════════════
-- H. Faz 1 re-review yan kalem 3 — çapraz-org FK negatifi: org-B
--    organization_id + org-A child_guardian_id ile guardian_court_orders
--    INSERT -> bileşik FK 23503 (postgres/service_role bağlamında; RLS
--    izolasyonu 57_vasi_veli.sql'de zaten kanıtlı, bu YALNIZ FK'yi sınar).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into guardian_court_orders (organization_id, child_guardian_id, court_decision_date, court_decision_no, court_name)
    values ('58101010-1010-1010-1010-101010101012',
            (select child_guardian_id from u3_bond),
            '2026-01-01','2026/999','Capraz Org Mahkemesi')$$,
  '23503', null, 'yan kalem 3: org-B organization_id + org-A child_guardian_id -> bilesik FK 23503'); -- 58

-- ════════════════════════════════════════════════════════════════════
-- I. G22 Faz 2.5 (mini-görev) — delete_child_contact teslim-kaydı koruması.
--    contact 0005 (Kurulum) BİR attendance kaydında referans veriliyor.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa58-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.delete_child_contact('58101010-1010-1010-1010-101010101011','58702000-0000-0000-0000-000000000005')$$,
  'P0001','kayit_referansli','delete_child_contact: attendance''ta referans veren contact hard-delete edilemez -> kayit_referansli (AYRI literal, gecersiz_durum DEĞİL — fix turu 2)'); -- 59
select results_eq(
  $$select count(*)::int from audit_log where organization_id='58101010-1010-1010-1010-101010101011'
     and action='contact.deleted' and diff->>'contact_id'='58702000-0000-0000-0000-000000000005'$$,
  array[0], 'delete_child_contact: reddedilen silme icin contact.deleted audit HIC YAZILMADI'); -- 60

select lives_ok(
  $$select public.delete_child_contact('58101010-1010-1010-1010-101010101011','58702000-0000-0000-0000-000000000003')$$,
  'delete_child_contact: hicbir attendance kaydinda referans YOKKEN silme basarili (hata firlatmaz)'); -- 61
reset role;

select is_empty(
  $$select 1 from child_contacts where id='58702000-0000-0000-0000-000000000003'$$,
  'delete_child_contact: referanssiz contact satiri GERCEKTEN silindi'); -- 62
select isnt_empty(
  $$select 1 from child_contacts where id='58702000-0000-0000-0000-000000000005'$$,
  'delete_child_contact: referansli contact satiri KORUNDU (silinmedi)'); -- 63
select results_eq(
  $$select count(*)::int from audit_log where organization_id='58101010-1010-1010-1010-101010101011'
     and action='contact.deleted' and diff->>'contact_id'='58702000-0000-0000-0000-000000000003'$$,
  array[1], 'delete_child_contact: basarili silme icin TAM 1 contact.deleted audit satiri yazildi'); -- 64

select * from finish();
rollback;
