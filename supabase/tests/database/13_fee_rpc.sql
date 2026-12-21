-- Aidat yazma yolu: save_fee_plan + generate_invoices DEFINER RPC'leri.
-- Kaynak: Aşama 11 Görev 2 brief'i. Seed kalıbı: 11_daily_reports.sql.
--
-- Gece-flake düzeltmesi (Aşama 13 Görev 10, madde 5): fikstürdeki TÜM eski
-- (Postgres oturum saat dilimine bağlı, örtük) "bugün" kullanımları artık
-- RPC'lerin İÇİNDE kullandığı AYNI takvim kaynağıyla — `(now() at time zone
-- 'Europe/Istanbul')::date` — yazılıyor. Eski kullanım oturumun VARSAYILAN
-- saat dilimini (CI'da genelde UTC) esas alıyordu; o dilim İstanbul
-- DEĞİLSE, 21:00-24:00 UTC penceresinde "bugün" İstanbul'un BİR GÜN
-- GERİSİNDE kalıyor, bu da fikstürün kurduğu due_date'lerle RPC'nin (ör.
-- generate_invoices'ın "bugün+2 yıldan ileri" kontrolü) İÇİNDE hesapladığı
-- İstanbul-bugünü arasında UYUŞMAZLIK yaratıp testleri o pencerede kırmızıya
-- düşürüyordu. RPC gövdeleri BU migrasyonda DEĞİŞMEDİ, yalnız test fikstürü.

begin;
create extension if not exists pgtap with schema extensions;
select plan(40); -- Y2-2: 48→44 — save_fee_plan'in "abonelik iptalliyken plan yazılamaz" ve "starter org aidat planı yazamaz" ile generate_invoices'in "abonelik iptalliyken fatura üretilemez" ve "starter org uydurma id'lerle bile ozellik_yok" iddiaları kalktı (abonelik ve özellik kapıları söküldü) · Y5-4b: 44→40 — teacher T ve parent F'nin "plan yazamaz" / "fatura üretemez" iddiaları (14, 15, 37, 37b) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A13: owner A, suspended admin E (Y5-4b: teacher T ve parent F fikstürü çıktı).
--   4 çocuk: C1-C3 aktif, C4 soft-deleted.
-- Org B13 (cross-tenant): owner B. 1 aktif çocuk C_B +
--   doğrudan eklenmiş bir aidat planı P_B (RPC ile DEĞİL — org A'nın
--   planını güncelleyememesi testi için).
-- Org C13: owner C (eski ozellik_yok kapısı hedefi; kapı Y2-2'de söküldü).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa13-0000-0000-0000-000000000001','authenticated','authenticated','owner-a13@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb13-0000-0000-0000-000000000001','authenticated','authenticated','owner-b13@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd13-0000-0000-0000-000000000001','authenticated','authenticated','owner-c13@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee13-0000-0000-0000-000000000001','authenticated','authenticated','suspended-a13@test.local', now());

insert into organizations (id, name, slug) values
  ('13101010-1010-1010-1010-101010101011','Okul A13','okul-a13-test'),
  ('13101010-1010-1010-1010-101010101012','Okul B13','okul-b13-test'),
  ('13101010-1010-1010-1010-101010101013','Okul C13','okul-c13-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('13101010-1010-1010-1010-101010101011','aaaaaa13-0000-0000-0000-000000000001','owner','active'),
  ('13101010-1010-1010-1010-101010101011','eeeeee13-0000-0000-0000-000000000001','admin','suspended'),
  ('13101010-1010-1010-1010-101010101012','bbbbbb13-0000-0000-0000-000000000001','owner','active'),
  ('13101010-1010-1010-1010-101010101013','dddddd13-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('13401000-0000-0000-0000-000000000001','13101010-1010-1010-1010-101010101011','Cocuk','Bir','2022-01-01','active'),
  ('13401000-0000-0000-0000-000000000002','13101010-1010-1010-1010-101010101011','Cocuk','Iki','2022-02-01','active'),
  ('13401000-0000-0000-0000-000000000003','13101010-1010-1010-1010-101010101011','Cocuk','Uc','2022-03-01','active'),
  ('13401000-0000-0000-0000-000000000004','13101010-1010-1010-1010-101010101011','Cocuk','Silinmis','2022-04-01','active');
update children set deleted_at = now() where id = '13401000-0000-0000-0000-000000000004';

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('134010b0-0000-0000-0000-000000000001','13101010-1010-1010-1010-101010101012','Cocuk','OrgB','2022-01-01','active');

-- Org B'nin aidat planı: RPC ile DEĞİL, doğrudan (Org B'nin abonesizliği
-- save_fee_plan üzerinden oluşturmayı engellerdi — bu testin amacı o değil).
insert into fee_plans (id, organization_id, name, amount, period) values
  ('f3b00000-0000-0000-0000-000000000001','13101010-1010-1010-1010-101010101012','B Planı', 6000.00,'monthly');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','save_fee_plan', array['jsonb'], 'save_fee_plan fonksiyonu var');           -- 1
select has_function('public','generate_invoices', array['jsonb'], 'generate_invoices fonksiyonu var');   -- 2

-- ════════════════════════════════════════════════════════════════════
-- save_fee_plan: KABUL ÖLÇÜTÜ (INSERT → UPDATE → tutar-bağımsızlığı)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa13-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table plan1_res as
select public.save_fee_plan(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id', null,
    'name','A Tam Gün','amount',5000.00,'period','monthly',
    'academic_year','2026-2027','is_active',true
  )
) as id;

select ok((select id is not null from plan1_res), 'INSERT: save_fee_plan uuid döner');                    -- 3
select ok(
  (select name='A Tam Gün' and amount=5000.00 and period='monthly'
     and academic_year='2026-2027' and is_active=true
     and organization_id='13101010-1010-1010-1010-101010101011'
   from fee_plans where id=(select id from plan1_res)),
  'INSERT: satır değerleri (ad/tutar/dönem/yıl/aktif/org) doğru');                                         -- 4
select isnt_empty(
  $$select 1 from audit_log where action='fee_plan.created'
    and entity_id=(select id from plan1_res)$$,
  'audit_log''a fee_plan.created yazıldı');                                                                -- 5

select public.save_fee_plan(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id', (select id from plan1_res)::text,
    'name','A Tam Gün Güncel','amount',5500.00,'period','monthly',
    'academic_year','2026-2027','is_active',true
  )
);
select ok(
  (select name='A Tam Gün Güncel' and amount=5500.00
   from fee_plans where id=(select id from plan1_res)),
  'UPDATE: ad ve tutar değişti');                                                                          -- 6
select isnt_empty(
  $$select 1 from audit_log where action='fee_plan.updated'
    and entity_id=(select id from plan1_res)$$,
  'audit_log''a fee_plan.updated yazıldı');                                                                -- 7

-- Gerçek üretilmiş bir fatura: P1/C1, GEÇMİŞ bir due_date (dönem başı
-- gecikmiş üretim meşru) — üretim anındaki tutar (5500.00) KOPYALANIR.
create temporary table inv_amt_res as
select public.generate_invoices(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id',(select id from plan1_res)::text,
    'due_date',((now() at time zone 'Europe/Istanbul')::date - 200)::text,
    'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000001')
  )
) as r;
select ok(
  (select (r->>'created')::int=1 and (r->>'skipped')::int=0 from inv_amt_res),
  'ön-koşul: C1 için tek fatura üretildi (created=1)');                                                    -- 8

create temporary table inv_amt_before as
select amount from invoices
where child_id='13401000-0000-0000-0000-000000000001'
  and fee_plan_id=(select id from plan1_res) and due_date=((now() at time zone 'Europe/Istanbul')::date - 200);
select ok((select amount=5500.00 from inv_amt_before), 'ön-koşul: üretilen faturanın tutarı 5500.00');    -- 9

-- Planın tutarı TEKRAR değişir (5500.00 → 7000.00) — ÖNCEDEN üretilmiş fatura ETKİLENMEMELİ.
select public.save_fee_plan(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id', (select id from plan1_res)::text,
    'name','A Tam Gün Güncel','amount',7000.00,'period','monthly',
    'academic_year','2026-2027','is_active',true
  )
);
select ok(
  (select amount=7000.00 from fee_plans where id=(select id from plan1_res)),
  'ikinci UPDATE: plan tutarı 7000.00''ye güncellendi');                                                   -- 10
select ok(
  (select i.amount = b.amount
   from invoices i, inv_amt_before b
   where i.child_id='13401000-0000-0000-0000-000000000001'
     and i.fee_plan_id=(select id from plan1_res) and i.due_date=((now() at time zone 'Europe/Istanbul')::date - 200)),
  'tutar UPDATE''i ÖNCEDEN üretilmiş faturanın amount''unu DEĞİŞTİRMEDİ (öncesi=sonrası=5500.00)');        -- 11

-- ════════════════════════════════════════════════════════════════════
-- save_fee_plan: org B''nin planını güncelleme → plan_bulunamadi
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id','f3b00000-0000-0000-0000-000000000001',
        'name','Ele Gecirilmis','amount',1000.00,'period','monthly','is_active',true
      )
    )$$,
  'P0001','plan_bulunamadi','org A kimliğiyle org B''nin planı güncellenemez');                            -- 12

-- ════════════════════════════════════════════════════════════════════
-- save_fee_plan: guard negatifleri (cross-tenant + suspended; Y5-4b: teacher / parent çıktı)
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"bbbbbb13-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','X','amount',100.00,'period','monthly','is_active',true))$$,
  'P0001','yetkisiz','org B''nin owner''ı org A''ya üye olmadan plan yazamaz (cross-tenant)');             -- 13

-- Hakemlik düzeltmesi (BULGU 1 — bkz. rapor EK): fee_plan_id ayrıştırması
-- kapılardan ÖNCEYDİ; org-dışı (üye olmayan) bir çağıran BOZUK BİÇİMLİ bir
-- fee_plan_id gönderdiğinde `yetkisiz` yerine `gecersiz_girdi` alıyordu —
-- bilgi sızdıran davranış (varlık kontrolü, yetki kontrolünden önce
-- çalışıyormuş gibi görünüyordu). owner-b13 hâlâ oturumda (cross-tenant).
select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id','not-a-uuid',
        'name','X','amount',100.00,'period','monthly','is_active',true))$$,
  'P0001','yetkisiz','org-dışı çağıran + bozuk biçimli fee_plan_id → yetkisiz (gecersiz_girdi DEĞİL)');    -- 14

select set_config('request.jwt.claims','{"sub":"eeeeee13-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','X','amount',100.00,'period','monthly','is_active',true))$$,
  'P0001','yetkisiz','askıya alınmış üye aidat planı yazamaz');                                            -- 16

select set_config('request.jwt.claims','{"sub":"aaaaaa13-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- save_fee_plan: abonelik_yok ve ozellik_yok iddiaları (17, 18) Y2-2'de kalktı — abonelik ve özellik
-- kapıları söküldü (numaralar yeniden yazılmaz). Org A / C abonelik fikstürleri Y2-4'e kadar yerinde durur.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- save_fee_plan: alan doğrulamaları
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','X','amount',-5,'period','monthly','is_active',true))$$,
  'P0001','gecersiz_girdi','amount=-5 → gecersiz_girdi');                                                  -- 19

select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','X','amount',99999999999999999999,'period','monthly','is_active',true))$$,
  'P0001','gecersiz_girdi','amount aşırı büyük (22003 sarmalı) → gecersiz_girdi');                         -- 20

select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','X','amount',1000001,'period','monthly','is_active',true))$$,
  'P0001','gecersiz_girdi','amount 1.000.000''ı aşıyor → gecersiz_girdi');                                 -- 21

select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','X','amount',100.00,'period','weekly','is_active',true))$$,
  'P0001','gecersiz_girdi','period=''weekly'' → gecersiz_girdi');                                          -- 22

select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name','   ','amount',100.00,'period','monthly','is_active',true))$$,
  'P0001','gecersiz_girdi','name boşluk-yalnız (trim sonrası boş) → gecersiz_girdi');                      -- 23

select throws_ok(
  $$select public.save_fee_plan(
      jsonb_build_object('organization_id','13101010-1010-1010-1010-101010101011',
        'name',repeat('a',81),'amount',100.00,'period','monthly','is_active',true))$$,
  'P0001','gecersiz_girdi','name 81 karakter → gecersiz_girdi');                                           -- 24

-- ════════════════════════════════════════════════════════════════════
-- generate_invoices: KABUL ÖLÇÜTÜ (3 çocuk → idempotent → cancelled yeniden üretim)
-- ════════════════════════════════════════════════════════════════════
create temporary table gen3_res as
select public.generate_invoices(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id',(select id from plan1_res)::text,
    'due_date',((now() at time zone 'Europe/Istanbul')::date - 10)::text,
    'child_ids', jsonb_build_array(
      '13401000-0000-0000-0000-000000000001',
      '13401000-0000-0000-0000-000000000002',
      '13401000-0000-0000-0000-000000000003'
    )
  )
) as r;
select ok(
  (select (r->>'created')::int=3 and (r->>'skipped')::int=0 from gen3_res),
  '3 çocuk → {"created":3,"skipped":0}');                                                                  -- 25
select ok(
  (select count(*)=3 from invoices
   where fee_plan_id=(select id from plan1_res) and due_date=((now() at time zone 'Europe/Istanbul')::date - 10)
     and amount=(select amount from fee_plans where id=(select id from plan1_res)))::boolean,
  '3 faturanın da amount''u plan.amount''a (7000.00) eşit');                                               -- 26

create temporary table gen3_repeat_res as
select public.generate_invoices(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id',(select id from plan1_res)::text,
    'due_date',((now() at time zone 'Europe/Istanbul')::date - 10)::text,
    'child_ids', jsonb_build_array(
      '13401000-0000-0000-0000-000000000001',
      '13401000-0000-0000-0000-000000000002',
      '13401000-0000-0000-0000-000000000003'
    )
  )
) as r;
select ok(
  (select (r->>'created')::int=0 and (r->>'skipped')::int=3 from gen3_repeat_res),
  'AYNI çağrı tekrar → {"created":0,"skipped":3} (idempotent)');                                           -- 27

reset role;
update invoices set status='cancelled'
where child_id='13401000-0000-0000-0000-000000000001'
  and fee_plan_id=(select id from plan1_res) and due_date=((now() at time zone 'Europe/Istanbul')::date - 10);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa13-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table gen_cancel_res as
select public.generate_invoices(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id',(select id from plan1_res)::text,
    'due_date',((now() at time zone 'Europe/Istanbul')::date - 10)::text,
    'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000001')
  )
) as r;
select ok(
  (select (r->>'created')::int=1 and (r->>'skipped')::int=0 from gen_cancel_res),
  'cancelled fatura VARSA yeniden üretim → created 1 (iptal engel değil, kısmi index''le ÇELİŞMEZ)');      -- 28

-- ════════════════════════════════════════════════════════════════════
-- BULGU 3 (hakemlik/kontrolör hükmü — "ŞİMDİ kapat"): eşzamanlılık sigortası.
-- exists()-ön-kontrolü TEK BAŞINA yetersiz (TOCTOU); pgTAP TEK bağlantı/TEK
-- transaction içinde çalıştığından gerçek çapraz-bağlantı yarışını ZAMANLAMA
-- olarak yeniden üretemez (aynı transaction'da kendi INSERT'imizi her zaman
-- görürüz — Postgres'in "read-your-own-writes" garantisi). Bu yüzden sigorta
-- İKİ ayrı, tamamlayıcı şekilde doğrulanıyor:
--  (a) kısmi unique index'in KENDİSİ, doğrudan çakışan bir INSERT'le (RPC
--      dışında) DB seviyesinde 23505 verdiğini VE cancelled ikizine izin
--      verdiğini kanıtlar (mekanizmanın sağlamlığı).
--  (b) RPC'nin, RPC DIŞINDA (herhangi bir kaynaktan — ör. kazanan bir yarış
--      çağrısı) önceden yerleşmiş bir çakışmayı sorunsuz "skipped" sayıp ham
--      hata sızdırmadığını kanıtlar (uçtan-uca zarafet).
-- ════════════════════════════════════════════════════════════════════
reset role;
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status) values
  ('13101010-1010-1010-1010-101010101011','13401000-0000-0000-0000-000000000002',
   (select id from plan1_res),((now() at time zone 'Europe/Istanbul')::date - 30),100.00,'pending');

select throws_ok(
  $$insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status) values
    ('13101010-1010-1010-1010-101010101011','13401000-0000-0000-0000-000000000002',
     (select id from plan1_res),((now() at time zone 'Europe/Istanbul')::date - 30),200.00,'pending')$$,
  '23505', 'duplicate key value violates unique constraint "invoices_child_plan_due_active_uq"',
  'kısmi unique index: aynı (child,plan,due) için ikinci AKTİF fatura DB seviyesinde reddedilir');          -- 28b

select lives_ok(
  $$insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status) values
    ('13101010-1010-1010-1010-101010101011','13401000-0000-0000-0000-000000000002',
     (select id from plan1_res),((now() at time zone 'Europe/Istanbul')::date - 30),300.00,'cancelled')$$,
  'kısmi unique index: AYNI tuple''a cancelled statüsünde ikinci satır İZİN VERİLİR (predikat exists()''le birebir)'); -- 28c

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa13-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table gen_race_res as
select public.generate_invoices(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'fee_plan_id',(select id from plan1_res)::text,
    'due_date',((now() at time zone 'Europe/Istanbul')::date - 30)::text,
    'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000002')
  )
) as r;
select ok(
  (select (r->>'created')::int=0 and (r->>'skipped')::int=1 from gen_race_res),
  'RPC DIŞINDA önceden yerleşmiş çakışan fatura varken RPC skipped sayar, ham 23505 SIZMAZ');               -- 28d

-- ════════════════════════════════════════════════════════════════════
-- generate_invoices: org B çocuğuyla → gecersiz_girdi
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 20)::text,
        'child_ids', jsonb_build_array('134010b0-0000-0000-0000-000000000001')
      )
    )$$,
  'P0001','gecersiz_girdi','org B''nin çocuğuyla → gecersiz_girdi');                                       -- 29

-- ════════════════════════════════════════════════════════════════════
-- generate_invoices: pasif planla → plan_bulunamadi
-- ════════════════════════════════════════════════════════════════════
create temporary table plan2_res as
select public.save_fee_plan(
  jsonb_build_object(
    'organization_id','13101010-1010-1010-1010-101010101011',
    'name','Pasif Plan','amount',1000.00,'period','yearly','is_active',false
  )
) as id;
select ok(
  (select is_active=false from fee_plans where id=(select id from plan2_res)),
  'ön-koşul: pasif plan (is_active=false) oluşturuldu');                                                   -- 30

select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan2_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 20)::text,
        'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000002')
      )
    )$$,
  'P0001','plan_bulunamadi','pasif (is_active=false) planla üretim → plan_bulunamadi');                    -- 31

-- ════════════════════════════════════════════════════════════════════
-- generate_invoices: boş / mükerrer / soft-deleted / aşırı ileri tarih
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 21)::text,
        'child_ids', jsonb_build_array()
      )
    )$$,
  'P0001','gecersiz_girdi','boş child_ids → gecersiz_girdi');                                              -- 32

select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 22)::text,
        'child_ids', jsonb_build_array(
          '13401000-0000-0000-0000-000000000002','13401000-0000-0000-0000-000000000002')
      )
    )$$,
  'P0001','gecersiz_girdi','mükerrer child_id (aynı çağrıda 2 kez) → gecersiz_girdi');                     -- 33

select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 23)::text,
        'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000004')
      )
    )$$,
  'P0001','gecersiz_girdi','soft-deleted çocuk (C4) → gecersiz_girdi');                                    -- 34

select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date + interval '2 years' + interval '1 day')::date::text,
        'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000002')
      )
    )$$,
  'P0001','gecersiz_girdi','due_date bugün+2 yıldan ileri → gecersiz_girdi');                               -- 35

-- ════════════════════════════════════════════════════════════════════
-- generate_invoices: kapı sırası (Y2-2: yalnız yetkisiz kapısı kaldı; abonelik_yok ve ozellik_yok kapıları söküldü)
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"bbbbbb13-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 24)::text,
        'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000002')
      )
    )$$,
  'P0001','yetkisiz','org B''nin owner''ı org A''ya üye olmadan fatura üretemez (cross-tenant)');           -- 36

-- BULGU 2 (global kısıt: zorunlu negatifler cross-tenant + suspended; Y5-4b'ye dek
-- teacher ve parent de sayılırdı — rol dışı üyelik yalnız duman dosyasında).
select set_config('request.jwt.claims','{"sub":"eeeeee13-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.generate_invoices(
      jsonb_build_object(
        'organization_id','13101010-1010-1010-1010-101010101011',
        'fee_plan_id',(select id::text from plan1_res),
        'due_date',((now() at time zone 'Europe/Istanbul')::date - 28)::text,
        'child_ids', jsonb_build_array('13401000-0000-0000-0000-000000000002')
      )
    )$$,
  'P0001','yetkisiz','askıya alınmış üye fatura üretemez');                                                -- 37c

select set_config('request.jwt.claims','{"sub":"aaaaaa13-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Y2-2: "abonelik iptalliyken fatura üretilemez" (38) ve "starter org uydurma id'lerle bile ozellik_yok" (39)
-- iddiaları kalktı — abonelik ve özellik kapıları söküldü (numaralar yeniden yazılmaz).

-- ════════════════════════════════════════════════════════════════════
-- generate_invoices: audit_log
-- ════════════════════════════════════════════════════════════════════
select isnt_empty(
  $$select 1 from audit_log where action='invoice.generated'
    and entity_id=(select id from plan1_res)
    and diff->>'created'='3' and diff->>'skipped'='0'$$,
  'audit_log''a invoice.generated yazıldı (diff: created=3/skipped=0)');                                   -- 40

reset role;

-- ════════════════════════════════════════════════════════════════════
-- anon: EXECUTE yok.
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select function_privs_are('public','save_fee_plan', array['jsonb'], 'anon', array[]::text[],
  'anon rolüne save_fee_plan için EXECUTE yok');                                                           -- 41
select function_privs_are('public','generate_invoices', array['jsonb'], 'anon', array[]::text[],
  'anon rolüne generate_invoices için EXECUTE yok');                                                       -- 42

select * from finish();
rollback;
