-- G41 Görev 7 — tanım/başvuru RPC'leri v2 akış testleri. Kaynak:
-- docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4.2, §4.5, §4.6,
-- §4.7, E12; .superpowers/sdd/2026-08-27-g41-kura-v2/task-7-brief.md.
--
-- Kapsam: save_lottery v2 (criteria doğrulama matrisi, durum-bazlı allowlist,
-- Σ türetimi, ceremony_at→planned_date türetimi + istemci planned_date reddi,
-- v1-create reddi, v1-satır salt-okunur), save_application v2 (konum/gerekçe
-- matrisi, SE rıza geri çekme, family_group_id reddi, kura_kilitli locked
-- genişlemesi), save_family_group (create+ilk-üye-bağlama, join, leave-son-
-- üye-grup-silinir, delete-temizlik, kura_kilitli, çapraz-org, zaten_grupta),
-- save_class_request (kanonik sıra, upsert/tekrar, kura_kilitli, delete),
-- get_entry_card (yetki negatifi, boş sonuç, dolu dal).
--
-- Not (18_kura_islem.sql'den taşınan): planned_date/ceremony_at yapı
-- kontrolleri (has_column/col_type_is) BURADA — save_lottery'nin KENDİ v2
-- sözleşmesi artık bu dosyanın konusu.

begin;
create extension if not exists pgtap with schema extensions;
select plan(137); -- Y5-4b: 141→137 — teacher kapı negatifleri (10, 70, 87, 96) ve teacher üyeliği kalktı (rol dışı üyelik yalnız 147 duman dosyasında) · Y2-2: 143→141 — "org B98 abonelik olmadan kura olusturamaz" (abonelik_yok) ve "starter org (lottery:false) kura olusturamaz" (ozellik_yok) iddiaları kalktı (abonelik ve özellik kapıları söküldü)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — Org A98 (pro, active, lottery:true): owner A (Y5-4b: teacher T kalktı).
-- Org B98: ABONELİK YOK. Org C98 (starter, lottery:false): owner C.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa98-0000-0000-0000-000000000001','authenticated','authenticated','owner-a98@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc98-0000-0000-0000-000000000001','authenticated','authenticated','owner-b98@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd98-0000-0000-0000-000000000001','authenticated','authenticated','owner-c98@test.local', now());

insert into organizations (id, name, slug) values
  ('98101010-1010-1010-1010-101010101011','Okul A98','okul-a98-test'),
  ('98101010-1010-1010-1010-101010101012','Okul B98','okul-b98-test'),
  ('98101010-1010-1010-1010-101010101013','Okul C98','okul-c98-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('98101010-1010-1010-1010-101010101011','aaaaaa98-0000-0000-0000-000000000001','owner','active'),
  ('98101010-1010-1010-1010-101010101012','cccccc98-0000-0000-0000-000000000001','owner','active'),
  ('98101010-1010-1010-1010-101010101013','dddddd98-0000-0000-0000-000000000001','owner','active');

-- Havuz başvuruları (family_group/class_request fikstürleri için).
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('98401000-0000-0000-0000-000000000001','98101010-1010-1010-1010-101010101011','2098-2099','Cocuk98','Bir','2023-01-01','Veli98 1','05559800001'),
  ('98401000-0000-0000-0000-000000000002','98101010-1010-1010-1010-101010101011','2098-2099','Cocuk98','Iki','2023-01-02','Veli98 2','05559800002'),
  ('98401000-0000-0000-0000-000000000003','98101010-1010-1010-1010-101010101011','2098-2099','Cocuk98','Uc','2023-01-03','Veli98 3','05559800003'),
  ('98401000-0000-0000-0000-000000000004','98101010-1010-1010-1010-101010101011','2098-2099','Cocuk98','Dort','2023-01-04','Veli98 4','05559800004');
-- Çapraz-org başvuru (B98) — save_family_group'un org-scoped lookup'ını sınamak için.
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('98401000-0000-0000-0000-000000000009','98101010-1010-1010-1010-101010101012','2098-2099','Cocuk98','B-Org','2023-01-09','Veli98 B','05559800009');

-- pg_temp yardımcı — geçerli v2 criteria taban nesnesi (Σ quota=18, Σ reserve=3).
create or replace function pg_temp.g98_base_criteria() returns jsonb
language sql as $$
  select jsonb_build_object(
    'version', 2, 'template', 'resmi', 'reference_date', '2027-09-30',
    'show_initials', false,
    'age_groups', jsonb_build_array(
      jsonb_build_object('key','bes_yas','label','5 Yas','min_months',57,'max_months',71,
        'quota',10,'reserve_count',2,'class_ids', jsonb_build_array('98601000-0000-0000-0000-000000000001')),
      jsonb_build_object('key','dort_yas','label','4 Yas','min_months',45,'max_months',56,
        'quota',8,'reserve_count',1,'class_ids', jsonb_build_array('98601000-0000-0000-0000-000000000002'))
    ),
    'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')),
    'family_unit', true,
    'balance', jsonb_build_object('gender', true, 'age', false),
    'inclusion_max_per_class', 2,
    'class_capacity_max', 20
  );
$$;

select has_function('public','save_lottery', array['jsonb'], 'save_lottery fonksiyonu var');                                   -- 1
select has_function('public','save_application', array['jsonb'], 'save_application fonksiyonu var');                           -- 2
select has_function('public','save_family_group', array['jsonb'], 'save_family_group fonksiyonu var');                         -- 3
select has_function('public','save_class_request', array['jsonb'], 'save_class_request fonksiyonu var');                       -- 4
select has_function('public','get_entry_card', array['jsonb'], 'get_entry_card fonksiyonu var');                               -- 5

select has_column('public','lotteries','planned_date','lotteries.planned_date kolonu var');                                    -- 6
select col_type_is('public','lotteries','planned_date','date','lotteries.planned_date tipi date');                             -- 7
select has_column('public','lotteries','ceremony_at','lotteries.ceremony_at kolonu var');                                      -- 8
select col_type_is('public','lotteries','ceremony_at','timestamp with time zone','lotteries.ceremony_at tipi timestamptz');    -- 9

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — ÜÇ KAPI
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

-- Y5-4b: "teacher kura olusturamaz" (10) iddiası teacher üyeliğiyle birlikte kalktı (rol dışı üyelik yalnız 147
-- duman dosyasında).
-- Y2-2: "org B98 abonelik olmadan kura olusturamaz" (11, abonelik_yok) ve "starter org (lottery:false) kura
-- olusturamaz" (12, ozellik_yok) iddiaları kalktı — abonelik ve özellik kapıları söküldü (numaralar yeniden yazılmaz).

select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — v1-create reddi (kontrolör eki: "yeni kura yalnız v2")
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text))$$,
  'P0001','gecersiz_girdi','criteria HIC gonderilmeden CREATE -> gecersiz_girdi (v1-create reddi)');                            -- 13

select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_build_object('tiers', jsonb_build_array())))$$,
  'P0001','gecersiz_girdi','criteria.version=1 (v1 sekli, tiers) -> gecersiz_girdi');                                           -- 14

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — criteria v2 doğrulama matrisi (≥8 negatif, her biri TEK
-- alanı bozan mutasyon; taban g98_base_criteria() GEÇERLİDİR).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{template}', '"bilinmeyen"')))$$,
  'P0001','gecersiz_girdi','template=bilinmeyen -> gecersiz_girdi');                                                            -- 15

select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{reference_date}', '"bilinmeyen-tarih"')))$$,
  'P0001','gecersiz_girdi','reference_date bicimsiz -> gecersiz_girdi');                                                        -- 16

select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{reference_date}', '"2027-02-30"')))$$,
  'P0001','gecersiz_girdi','reference_date gercek olmayan takvim gunu (30 Subat) -> gecersiz_girdi');                           -- 17

-- (a) max_months KESIN AZALAN — diziyi ters çevirmek (5yas/4yas yer degistirir)
-- decreasing kuralini bozar (56 sonra 71, azalmiyor); overlap BOZULMAZ.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{age_groups}',
        jsonb_build_array(
          jsonb_build_object('key','dort_yas','label','4 Yas','min_months',45,'max_months',56,'quota',8,'reserve_count',1,'class_ids',jsonb_build_array('98601000-0000-0000-0000-000000000002')),
          jsonb_build_object('key','bes_yas','label','5 Yas','min_months',57,'max_months',71,'quota',10,'reserve_count',2,'class_ids',jsonb_build_array('98601000-0000-0000-0000-000000000001'))
        )))) $$,
  'P0001','gecersiz_girdi','age_groups max_months azalan degil (sira ters) -> gecersiz_girdi');                                 -- 18

-- (b) aralıklar kesişir — dort_yas.max_months 60'a cikar (57-71 ile cakisir).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{age_groups,1,max_months}', '60')))$$,
  'P0001','gecersiz_girdi','age_groups araliklari cakisiyor -> gecersiz_girdi');                                                -- 19

-- (c0) grup İÇİNDE class_ids tekrarı.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{age_groups,0,class_ids}',
        jsonb_build_array('98601000-0000-0000-0000-000000000001','98601000-0000-0000-0000-000000000001'))))$$,
  'P0001','gecersiz_girdi','ayni grup icinde class_ids tekrari -> gecersiz_girdi');                                             -- 20

-- (c) gruplar ARASI class_ids çakışması (E14).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{age_groups,1,class_ids}',
        jsonb_build_array('98601000-0000-0000-0000-000000000001'))))$$,
  'P0001','gecersiz_girdi','ayni sinif iki farkli gruba atanmis (E14) -> gecersiz_girdi');                                      -- 21

-- (d) 'ozel' + class_capacity_max>20 (ÖÖKY 48(1)).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria() || jsonb_build_object('template','ozel','class_capacity_max',25)))$$,
  'P0001','gecersiz_girdi','ozel sablon + class_capacity_max=25 (>20) -> gecersiz_girdi');                                      -- 22

-- priority_tiers grup içi tekrar.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{priority_tiers}',
        jsonb_build_array(jsonb_build_array('sibling','sibling')))))$$,
  'P0001','gecersiz_girdi','priority_tiers ayni katmanda tekrar eden anahtar -> gecersiz_girdi');                               -- 23

-- priority_tiers bilinmeyen anahtar.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{priority_tiers}',
        jsonb_build_array(jsonb_build_array('bilinmeyen_anahtar')))))$$,
  'P0001','gecersiz_girdi','priority_tiers bilinmeyen anahtar -> gecersiz_girdi');                                              -- 24

-- family_unit eksik (zorunlu alan).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', (pg_temp.g98_base_criteria() - 'family_unit')))$$,
  'P0001','gecersiz_girdi','family_unit alani eksik -> gecersiz_girdi');                                                        -- 25

-- Bilinmeyen üst-düzey anahtar (strictObject).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria() || jsonb_build_object('bilinmeyen_alan', 1)))$$,
  'P0001','gecersiz_girdi','criteria bilinmeyen ust-duzey anahtar -> gecersiz_girdi');                                          -- 26

-- quota aralık dışı.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{age_groups,0,quota}', '0')))$$,
  'P0001','gecersiz_girdi','age_groups quota=0 -> gecersiz_girdi');                                                             -- 27

-- min_months > max_months (tek grup içi).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', jsonb_set(pg_temp.g98_base_criteria(), '{age_groups,0,min_months}', '80')))$$,
  'P0001','gecersiz_girdi','min_months(80) > max_months(71) -> gecersiz_girdi');                                                -- 28

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — CREATE başarı + Σ türetimi + ceremony_at→planned_date
-- ════════════════════════════════════════════════════════════════════
create temporary table t98_lottery (name text primary key, id uuid);

-- Düzeltme turu 2 (Y2, ÖNEMLİ — kontrolör düzeltmesi): mutlak gelecek tarih
-- literalleri (ör. '2027-10-05') TARİH BOMBASIdır — o tarih geçtiğinde
-- save_lottery'nin KENDİ "ceremony_at geçmişse reddedilir" kapısı (B5) bu
-- dosyayı BAŞTAN SONA kırardı. Tüm ceremony_at değerleri `now() + interval`
-- tabanlı (47_lokasyon_damga.sql kalıbı AYNEN); `now()` bu dosyanın TEK
-- transaction'ı boyunca SABİT olduğundan AYNI ifade İKİ yerde (create +
-- assert) kullanılırsa bit-bit AYNI değeri üretir.
insert into t98_lottery values ('draft', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Kura','period','2050-2051',
    'ceremony_at',(now() + interval '400 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));

select ok((select id is not null from t98_lottery where name='draft'), 'save_lottery create: uuid dondu');                     -- 29

select ok(
  (select status='draft' and quota=18 and reserve_count=3 and (criteria->>'version')='2'
   from lotteries where id=(select id from t98_lottery where name='draft')),
  'Sigma turetimi: quota=Sum(10,8)=18, reserve_count=Sum(2,1)=3, criteria.version=2 yazildi');                                  -- 30

select is(
  (select planned_date from lotteries where id=(select id from t98_lottery where name='draft')),
  ((now() + interval '400 days') at time zone 'Europe/Istanbul')::date,
  'ceremony_at (now()+400 gun) -> planned_date (Europe/Istanbul) AYNI takvim gunu');                                            -- 31

select is(
  (select criteria from lotteries where id=(select id from t98_lottery where name='draft')),
  pg_temp.g98_base_criteria(),
  'TK-E: saklanan criteria dogrulama-SONRASI normalize hal (gonderilenle AYNI, ham degil)');                                    -- 32

-- Düzeltme turu 1 (B7) — AYIRT EDİCİ normalize testi: girdi İSTEMLİ OLARAK
-- FARKLI (boşluklu label + BÜYÜK harf uuid + opsiyonel alanlar EKSİK),
-- saklanan hâl İSE beklenen NORMALIZE şekille AYNI olmalı — yukarıdaki #32
-- girdi zaten normalize göründüğünden "kopyalama hatası" bile geçebilirdi.
insert into t98_lottery values ('normalize', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','T','period','2049-2050','ceremony_at',(now()+interval '30 days')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'resmi', 'reference_date', '2027-09-30',
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','bes_yas','label','  5 Yas  ','min_months',57,'max_months',71,
          'quota',10,'reserve_count',2,'class_ids', jsonb_build_array('98ABCDEF-0000-0000-0000-000000000001'))
      ),
      'priority_tiers', jsonb_build_array(),
      'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false)
      -- show_initials/inclusion_max_per_class/class_capacity_max BİLİNÇLİ EKSİK.
    )))
));

select is(
  (select criteria from lotteries where id=(select id from t98_lottery where name='normalize')),
  jsonb_build_object(
    'version', 2, 'template', 'resmi', 'reference_date', '2027-09-30',
    'show_initials', false,
    'age_groups', jsonb_build_array(
      jsonb_build_object('key','bes_yas','label','5 Yas','min_months',57,'max_months',71,
        'quota',10,'reserve_count',2,'class_ids', jsonb_build_array('98abcdef-0000-0000-0000-000000000001'))
    ),
    'priority_tiers', jsonb_build_array(),
    'family_unit', true,
    'balance', jsonb_build_object('gender', false, 'age', false),
    'inclusion_max_per_class', 2,
    'class_capacity_max', 20
  ),
  'B7: girdi (bosluklu label + BUYUK harf uuid + eksik opsiyoneller) normalize edildi (trim+lower+varsayilanlar) — STORED girdiden FARKLI, beklenen normalize sekille AYNI');

select isnt_empty(
  $$select 1 from audit_log where action='lottery.created' and entity_type='lottery'
    and entity_id=(select id from t98_lottery where name='draft')$$,
  'audit_log''a lottery.created yazildi');                                                                                      -- 33

-- İstemci planned_date GÖNDEREMEZ.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2051-2052','ceremony_at',(now()+interval '30 days')::text,
      'planned_date','2027-01-01','criteria', pg_temp.g98_base_criteria()))$$,
  'P0001','gecersiz_girdi','istemci planned_date gonderirse -> gecersiz_girdi');                                                -- 34

-- Düzeltme turu 1 (B5, kontrolör kararı) — ceremony_at GEÇMİŞSE reddedilir.
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','T','period','2051-2052','ceremony_at',(now() - interval '1 day')::text,
      'criteria', pg_temp.g98_base_criteria()))$$,
  'P0001','gecersiz_girdi','ceremony_at GECMISTE (dun) -> gecersiz_girdi (B5)');

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — UPDATE (draft'ta serbest) + kura_bulunamadi
-- ════════════════════════════════════════════════════════════════════
select is(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='draft'),
      'title','A98 Kura V2','period','2050-2051','ceremony_at',(now() + interval '400 days')::text,
      'criteria', pg_temp.g98_base_criteria()))),
  (select id from t98_lottery where name='draft'),
  'save_lottery update (draft): AYNI id donuyor');                                                                              -- 35

select is(
  (select title from lotteries where id=(select id from t98_lottery where name='draft')),
  'A98 Kura V2', 'draft update: title degisti');                                                                                -- 36

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','title','X','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria()))$$, gen_random_uuid()::text),
  'P0001','kura_bulunamadi','var olmayan lottery_id ile update -> kura_bulunamadi');                                            -- 37

select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','Baska','period','2050-2051','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria()))$$,
  'P0001','donem_kurasi_var','ayni (org,period) icin ikinci draft -> donem_kurasi_var');                                        -- 38

-- ════════════════════════════════════════════════════════════════════
-- B6 — 18_kura_islem.sql'den kaldırılan eski #85/#86/#87'nin v2 karşılığı.
-- ════════════════════════════════════════════════════════════════════

-- UPDATE yolunda unique_violation → donem_kurasi_var + yan etkisizlik.
insert into t98_lottery values ('p1', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','P1','period','2062-2063','ceremony_at',(now()+interval '30 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
insert into t98_lottery values ('p2', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','P2','period','2063-2064','ceremony_at',(now()+interval '30 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','title','P2','period','2062-2063','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria()))$$,
    (select id::text from t98_lottery where name='p2')),
  'P0001','donem_kurasi_var','B6: P2''nin period''unu P1''inkiyle cakistirmak (UPDATE) -> donem_kurasi_var (ham 23505 DEGIL)');

select is(
  (select period from lotteries where id=(select id from t98_lottery where name='p2')),
  '2063-2064', 'B6: P2 basarisiz update sonrasi ESKI period''unda KALDI (yan etkisiz basarisizlik)');
-- (B6'nın "approved döneme yeni draft reddi" yarısı — 'approved' fikstürü
-- BU NOKTADA henüz kurulmadığından — aşağıda, o fikstürden HEMEN SONRA.)

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — TK-B: v1 satır (criteria.version yok) salt-okunur.
-- ════════════════════════════════════════════════════════════════════
reset role;
insert into lotteries (id, organization_id, period, title, quota, reserve_count, status, created_by) values
  ('98901000-0000-0000-0000-000000000009','98101010-1010-1010-1010-101010101011','2052-2053','A98 V1 Kura',5,1,
   'draft','aaaaaa98-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','98901000-0000-0000-0000-000000000009',
      'title','X','period','2052-2053','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria()))$$,
  'P0001','gecersiz_durum','v1 satir (criteria.version yok) UPDATE -> gecersiz_durum (TK-B)');                                  -- 39

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — durum-bazlı allowlist (locked/approved/drawn), 4 durum.
-- ════════════════════════════════════════════════════════════════════
insert into t98_lottery values ('locked', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Locked Kura','period','2053-2054','ceremony_at',(now() + interval '410 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
reset role;
update lotteries set status='locked' where id=(select id from t98_lottery where name='locked');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','title','FARKLI BASLIK','period','2053-2054',
      'ceremony_at',(now() + interval '410 days')::text,'criteria', pg_temp.g98_base_criteria()))$$,
    (select id::text from t98_lottery where name='locked')),
  'P0001','gecersiz_durum','locked: title dokunusu (farkli deger) -> gecersiz_durum');                                          -- 40

select is(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='locked'),
      'title','A98 Locked Kura','period','2053-2054',
      'ceremony_at',(now() + interval '410 days')::text,'criteria', pg_temp.g98_base_criteria()))),
  (select id from t98_lottery where name='locked'),
  'K4 esi (#40): locked''ta title AYNI deger -> no-op basarili');                                                               -- 41

select is(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='locked'),
      'commission_members', jsonb_build_array('Komisyon Uyesi 1','Komisyon Uyesi 2')))),
  (select id from t98_lottery where name='locked'),
  'locked: commission_members SERBESTCE degisebilir');                                                                          -- 42

select is(
  (select commission_members from lotteries where id=(select id from t98_lottery where name='locked')),
  array['Komisyon Uyesi 1','Komisyon Uyesi 2'],
  'locked: commission_members GERCEKTEN yazildi');                                                                              -- 43

select is(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='locked'),
      'ceremony_notes', jsonb_build_object('itiraz_suresi_gun', 7)))),
  (select id from t98_lottery where name='locked'),
  'locked: ceremony_notes SERBESTCE degisebilir');                                                                              -- 44

select is(
  (select (ceremony_notes->>'itiraz_suresi_gun')::int from lotteries where id=(select id from t98_lottery where name='locked')),
  7, 'locked: ceremony_notes.itiraz_suresi_gun GERCEKTEN yazildi');                                                             -- 45

-- ── approved (TK-C: yalnız ceremony_notes.onaylayan_unvan + public_until
--    kısaltma; commission_members DAHİL başka HİÇBİR alan). ────────────
insert into t98_lottery values ('approved', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Approved Kura','period','2054-2055','ceremony_at',(now() + interval '420 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
reset role;
update lotteries set status='approved', public_until=now()+interval '180 days',
  ceremony_notes = jsonb_build_object('itiraz_suresi_gun', 10)
  where id=(select id from t98_lottery where name='approved');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Düzeltme turu 1 (B2, kontrolör kararı): approved'da allowlist-dışı dokunuş
-- artık `kura_onaylandi` — locked'takinden (`gecersiz_durum`) AYRIŞIR (kura
-- ONAYLANMIŞ, §3 kapalı listesi).
select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','commission_members', jsonb_build_array('Yeni Uye')))$$,
    (select id::text from t98_lottery where name='approved')),
  'P0001','kura_onaylandi','approved: commission_members dokunusu -> kura_onaylandi (TK-C, locked''takinden DAHA DAR)');        -- 46

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','ceremony_notes', jsonb_build_object('itiraz_suresi_gun', 99)))$$,
    (select id::text from t98_lottery where name='approved')),
  'P0001','kura_onaylandi','approved: ceremony_notes.itiraz_suresi_gun (onaylayan_unvan DISI) degisirse -> kura_onaylandi');    -- 47

-- B8 tamamlama — locked×criteria ve locked×ceremony_at (title dışındaki
-- "temel" alanlara da AYNI kilit uygulanıyor mu).
select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s',
      'criteria', pg_temp.g98_base_criteria() || jsonb_build_object('inclusion_max_per_class', 5)))$$,
    (select id::text from t98_lottery where name='locked')),
  'P0001','gecersiz_durum','locked: criteria dokunusu (farkli deger) -> gecersiz_durum (B8)');

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','ceremony_at',(now() + interval '411 days')::text))$$,
    (select id::text from t98_lottery where name='locked')),
  'P0001','gecersiz_durum','locked: ceremony_at dokunusu (farkli deger) -> gecersiz_durum (B8)');

-- B11 — lottery.updated diff'i artik {fields:[...]} (deger DEGIL, dokunulan
-- alan adi listesi); locked'ta yalniz commission_members/ceremony_notes
-- dokunuldugundan 'title'/'period' asla FIELDS icinde OLMAMALI.
select ok(
  (select (diff->'fields') ? 'commission_members' and not ((diff->'fields') ? 'title')
   from audit_log where action='lottery.updated' and entity_type='lottery'
     and entity_id=(select id from t98_lottery where name='locked')
     and (diff->'fields') ? 'commission_members'
   order by created_at desc limit 1),
  'B11: lottery.updated diff''i {fields:[...]} tasir — commission_members VAR, dokunulmayan title YOK');

select is(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='approved'),
      'ceremony_notes', jsonb_build_object('onaylayan_unvan', 'Okul Mudur V.')))),
  (select id from t98_lottery where name='approved'),
  'approved: ceremony_notes.onaylayan_unvan SERBESTCE degisebilir (TEK istisna)');                                              -- 48

select is(
  (select ceremony_notes from lotteries where id=(select id from t98_lottery where name='approved')),
  jsonb_build_object('itiraz_suresi_gun', 10, 'onaylayan_unvan', 'Okul Mudur V.'),
  'approved: onaylayan_unvan YAZILDI, itiraz_suresi_gun (dokunulmayan) KORUNDU');                                                -- 49

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','public_until', (now()+interval '365 days')::text))$$,
    (select id::text from t98_lottery where name='approved')),
  'P0001','gecersiz_durum','approved: public_until UZATMA -> gecersiz_durum (yalniz kisaltma)');                                -- 50

-- Düzeltme turu 2 (B8 test borcu) — pozitif kısaltma artık YAZILAN DEĞERİ
-- doğrular (`is()`, `lives_ok` DEĞİL — "hata fırlatmadı" tek başına "doğru
-- değeri yazdı" ANLAMINA gelmez).
select ok(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='approved'),
      'public_until', (now()+interval '30 days')::text)) is not null),
  'K4 esi (#50): approved public_until KISALTMA -> cagri basarili');                                                            -- 51

select is(
  (select public_until from lotteries where id=(select id from t98_lottery where name='approved')),
  now()+interval '30 days',
  'B8: approved public_until GERCEKTEN kisaltilmis DEGERE (now()+30 gun) yazildi (is(), lives_ok DEGIL)');

-- B8 tamamlama — public_until zaten NULL olan bir onaylı kurada kısaltma
-- denemesi (kısaltacak bir değer yok) -> gecersiz_durum (mevcut kodun
-- `v_lottery.public_until is null` dalı).
insert into t98_lottery values ('approved-nopublic', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Approved Public NULL','period','2058-2059','ceremony_at',(now() + interval '430 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
reset role;
update lotteries set status='approved' where id=(select id from t98_lottery where name='approved-nopublic');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','public_until', (now()+interval '30 days')::text))$$,
    (select id::text from t98_lottery where name='approved-nopublic')),
  'P0001','gecersiz_durum','B8: public_until HALEN NULL olan onaylı kurada kisaltma denemesi -> gecersiz_durum (kisaltacak deger yok)');

-- B6 (devam) — approved döneme YENİ bir draft CREATE edilemez ('approved'
-- fikstürü artık kurulu — period 2054-2055).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'title','Approved Donemi Ikinci Tur','period','2054-2055','ceremony_at',(now()+interval '30 days')::text,
      'criteria', pg_temp.g98_base_criteria()))$$,
  'P0001','donem_kurasi_var','B6: approved donemine (2054-2055) yeni draft -> donem_kurasi_var');

-- ════════════════════════════════════════════════════════════════════
-- Düzeltme turu 2 (Y1, ÖNEMLİ) — geçmiş-tarih kapısının İKİ gölgeleme
-- senaryosu. Kapı artık YALNIZ draft'ta çalışıyor (bkz. migration TK-ceremony
-- bloğu) — burada bu iki senaryo AÇIKÇA pinlenir.
-- ════════════════════════════════════════════════════════════════════

-- (a) Locked kura, töreni GEÇMİŞ (draw henüz yapılmadı — gerçekçi bir ara
--     durum) — AYNI (dokunulmamış) ceremony_at ile tam-form no-op resubmit
--     BAŞARILI olmalı (önceden HER ZAMAN gecersiz_girdi alıyordu, değer
--     AYNI kalsa bile — kapı no-op karşılaştırmasından ÖNCE çalışıyordu).
insert into t98_lottery values ('locked-past', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Locked Gecmis','period','2056-2057','ceremony_at',(now() + interval '450 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
reset role;
update lotteries set status='locked', ceremony_at = now() - interval '2 hours'
  where id=(select id from t98_lottery where name='locked-past');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='locked-past'),
      'title','A98 Locked Gecmis','period','2056-2057',
      'ceremony_at',(select ceremony_at::text from lotteries where id=(select id from t98_lottery where name='locked-past')),
      'criteria', pg_temp.g98_base_criteria()))),
  (select id from t98_lottery where name='locked-past'),
  'Y1(a): locked kura toren saati GECMIS olsa bile AYNI (dokunulmamis) ceremony_at ile tam-form no-op BASARILI (gecersiz_girdi YOK)');

-- (b) Approved kura — ceremony_at (doğal olarak geçmişte) FARKLI bir değer
--     denemesi -> kura_onaylandi'ye ULAŞMALI (öncesinde bu satıra hiç
--     erişilemiyordu — geçmiş-tarih kapısı ondan ÖNCE gecersiz_girdi
--     fırlatıyordu).
insert into t98_lottery values ('approved-past', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Approved Gecmis','period','2057-2058','ceremony_at',(now() + interval '460 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
reset role;
update lotteries set status='approved', ceremony_at = now() - interval '3 days'
  where id=(select id from t98_lottery where name='approved-past');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','ceremony_at',(now() + interval '461 days')::text))$$,
    (select id::text from t98_lottery where name='approved-past')),
  'P0001','kura_onaylandi','Y1(b): approved kurada (ceremony_at GECMISTE) FARKLI deger denemesi -> kura_onaylandi (gecersiz_girdi DEGIL)');

-- ── drawn: HİÇBİR alan (§3 "hiçbiri"). ─────────────────────────────────
insert into t98_lottery values ('drawn', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'title','A98 Drawn Kura','period','2055-2056','ceremony_at',(now() + interval '440 days')::text,
    'criteria', pg_temp.g98_base_criteria()))
));
reset role;
update lotteries set status='drawn' where id=(select id from t98_lottery where name='drawn');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.save_lottery(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','%s','commission_members', jsonb_build_array('Uye')))$$,
    (select id::text from t98_lottery where name='drawn')),
  'P0001','gecersiz_durum','drawn: HERHANGI bir alan dokunusu -> gecersiz_durum (kosulsuz)');                                   -- 52

reset role;

-- ════════════════════════════════════════════════════════════════════
-- save_application v2 — konum/gerekçe matrisi (RPC ikizleri, §4.2 CHECK).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','Konum',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000001',
      'lottery_position','havuz','position_reason_code','sehit_gazi'))$$,
  'P0001','gecersiz_girdi','havuz + gerekce kodu VERILMIS -> gecersiz_girdi');                                                  -- 53

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','Konum',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000001',
      'lottery_position','dogrudan'))$$,
  'P0001','gecersiz_girdi','dogrudan + gerekce kodu YOK -> gecersiz_girdi');                                                    -- 54

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','Konum',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000001',
      'lottery_position','dogrudan','position_reason_code','bilinmeyen'))$$,
  'P0001','gecersiz_girdi','dogrudan + bilinmeyen gerekce kodu -> gecersiz_girdi');                                             -- 55

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','Konum',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000001',
      'lottery_position','dogrudan','position_reason_code','okul_karari'))$$,
  'P0001','gecersiz_girdi','okul_karari + position_note YOK -> gecersiz_girdi');                                                -- 56

create temporary table t98_app (name text primary key, id uuid);

insert into t98_app values ('dogrudan1', (
  select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'period','2097-2098','child_first_name','Test','child_last_name','Dogrudan',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000002',
    'lottery_position','dogrudan','position_reason_code','sehit_gazi'))
));
select ok(
  (select lottery_position='dogrudan' and position_reason_code='sehit_gazi'
   from applications where id=(select id from t98_app where name='dogrudan1')),
  'K4 esi (#54/55): dogrudan+gecerli gerekce (sehit_gazi) -> basarili');                                                        -- 57

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','HavuzDisi',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000003',
      'lottery_position','havuz_disi','position_reason_code','sehit_gazi'))$$,
  'P0001','gecersiz_girdi','havuz_disi + dogrudan''in gerekce kodu (capraz) -> gecersiz_girdi');                                -- 58

insert into t98_app values ('havuzdisi1', (
  select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'period','2097-2098','child_first_name','Test','child_last_name','HavuzDisi',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000003',
    'lottery_position','havuz_disi','position_reason_code','okul_karari','position_note','Belge eksik teslim edilmedi'))
));
select ok(
  (select lottery_position='havuz_disi' and position_reason_code='okul_karari' and position_note is not null
   from applications where id=(select id from t98_app where name='havuzdisi1')),
  'K4 esi (#56): okul_karari + position_note DOLU -> basarili');                                                                -- 59

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','Override',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000004',
      'lottery_position','havuz','age_group_key_override','bes_yas'))$$,
  'P0001','gecersiz_girdi','age_group_key_override havuz konumunda -> gecersiz_girdi (yalniz dogrudan)');                       -- 60

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','Override',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000004',
      'lottery_position','dogrudan','position_reason_code','sehit_gazi',
      'age_group_key_override','BOZUK KEY!'))$$,
  'P0001','gecersiz_girdi','age_group_key_override bicimsiz -> gecersiz_girdi');                                                -- 61

insert into t98_app values ('override1', (
  select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'period','2097-2098','child_first_name','Test','child_last_name','Override',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000004',
    'lottery_position','dogrudan','position_reason_code','sehit_gazi','age_group_key_override','bes_yas'))
));
select is(
  (select age_group_key_override from applications where id=(select id from t98_app where name='override1')),
  'bes_yas', 'K4 esi (#60/61): dogrudan + gecerli age_group_key_override -> basarili');                                        -- 62

-- Düzeltme turu 1 (B4, kontrolör kararı) — UPDATE'te v2 alanları "anahtar
-- yoksa KORU": 'override1' (dogrudan/sehit_gazi/age_group_key_override=
-- bes_yas) yalnız v1 alanlarıyla (v2 anahtarları HİÇ gönderilmeden)
-- güncellenir — mevcut v2 değerleri DEĞİŞMEMELİ (önceden HER çağrıda
-- lottery_position sessizce 'havuz'a, special_education false'a, vb.
-- sıfırlanıyordu).
select public.save_application(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t98_app where name='override1'),
  'period','2097-2098','child_first_name','Test','child_last_name','OverrideGuncel',
  'birth_date', (current_date - interval '3 years')::date::text,
  'guardian_name','Veli Guncel','guardian_phone','05550000004'));

select ok(
  (select child_first_name='Test' and child_last_name='OverrideGuncel' and guardian_name='Veli Guncel'
     and lottery_position='dogrudan' and position_reason_code='sehit_gazi' and age_group_key_override='bes_yas'
   from applications where id=(select id from t98_app where name='override1')),
  'B4: v2 alanlari (lottery_position/position_reason_code/age_group_key_override) HIC gonderilmeyince KORUNDU, v1 alanlari (isim/veli) GERCEKTEN degisti');

-- Düzeltme turu 2 (B4 test borcu) — AÇIKÇA null gönderme "temizler" (kept
-- DEĞİL, "anahtar yok" ile "anahtar var + değer null" AYRI durumlar).

-- (i) lottery_position:null -> 'havuz' (position_reason_code de AÇIKÇA
--     null'lanır, aksi halde CHECK ihlali — 'havuzdisi1' dogrudan hedef).
select public.save_application(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t98_app where name='havuzdisi1'),
  'period','2097-2098','child_first_name','Test','child_last_name','HavuzDisi',
  'birth_date', (current_date - interval '3 years')::date::text,
  'guardian_name','Veli','guardian_phone','05550000003',
  'lottery_position', null, 'position_reason_code', null));

select ok(
  (select lottery_position='havuz' and position_reason_code is null
   from applications where id=(select id from t98_app where name='havuzdisi1')),
  'B4(i): lottery_position AÇIKÇA null gonderilince -> havuz''a TEMIZLENDI (kept DEGIL)');

-- (ii) special_education:null -> false (position_reason_code='personel_
--      cocugu' — ozel_egitim DEĞİL, SE geri çekme otomasyonuyla ÇAKIŞMASIN
--      diye bilinçli seçim; consent_health_data AÇIKÇA true resend edilir
--      ki auto-withdrawal YANLIŞLIKLA tetiklenmesin).
insert into t98_app values ('se3', (
  select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'period','2097-2098','child_first_name','Test','child_last_name','SE3',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000008',
    'lottery_position','dogrudan','position_reason_code','personel_cocugu',
    'special_education', true, 'consent_health_data', true))
));
select public.save_application(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t98_app where name='se3'),
  'period','2097-2098','child_first_name','Test','child_last_name','SE3',
  'birth_date', (current_date - interval '3 years')::date::text,
  'guardian_name','Veli','guardian_phone','05550000008',
  'lottery_position','dogrudan','position_reason_code','personel_cocugu',
  'special_education', null, 'consent_health_data', true));

select ok(
  (select not special_education and lottery_position='dogrudan' and position_reason_code='personel_cocugu'
   from applications where id=(select id from t98_app where name='se3')),
  'B4(ii): special_education AÇIKÇA null gonderilince -> false''a TEMIZLENDI (dogrudan/personel_cocugu ETKILENMEDI)');

-- (iii) preferred_class_ids: null İLE temizlenmez (gecersiz_girdi) — yalnız
--      AÇIKÇA [] göndererek temizlenir.
select public.save_application(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t98_app where name='se3'),
  'period','2097-2098','child_first_name','Test','child_last_name','SE3',
  'birth_date', (current_date - interval '3 years')::date::text,
  'guardian_name','Veli','guardian_phone','05550000008',
  'preferred_class_ids', jsonb_build_array('98601000-0000-0000-0000-000000000001')));

select is(
  (select preferred_class_ids from applications where id=(select id from t98_app where name='se3')),
  array['98601000-0000-0000-0000-000000000001']::uuid[],
  'B4(iii) fikstur: preferred_class_ids dolu deger ile GERCEKTEN yazildi');

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id',(select id::text from t98_app where name='se3'),
      'period','2097-2098','child_first_name','Test','child_last_name','SE3',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000008',
      'preferred_class_ids', null))$$,
  'P0001','gecersiz_girdi','B4(iii): preferred_class_ids AÇIKÇA null -> gecersiz_girdi (null ILE TEMIZLENMEZ, [] GEREKIR)');

select public.save_application(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t98_app where name='se3'),
  'period','2097-2098','child_first_name','Test','child_last_name','SE3',
  'birth_date', (current_date - interval '3 years')::date::text,
  'guardian_name','Veli','guardian_phone','05550000008',
  'preferred_class_ids', jsonb_build_array()));

select is(
  (select preferred_class_ids from applications where id=(select id from t98_app where name='se3')),
  '{}'::uuid[],
  'B4(iii) K4 esi: preferred_class_ids AÇIKÇA [] ile TEMIZLENDI (bos dizi basarili)');

-- (iv) dogrudan→havuz geçişi: lottery_position DEĞİŞTİRİLİR AMA position_
--      reason_code/age_group_key_override AÇIKÇA temizlenmezse ("kept"
--      semantiği eski dogrudan değerlerini korur) CHECK ihlaline düşer.
select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id',(select id::text from t98_app where name='override1'),
      'period','2097-2098','child_first_name','Test','child_last_name','OverrideGuncel',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli Guncel','guardian_phone','05550000004',
      'lottery_position','havuz'))$$,
  'P0001','gecersiz_girdi','B4(iv): dogrudan->havuz GECISI, reason/override AÇIKÇA temizlenmeden (kept eski dogrudan degerleri) -> gecersiz_girdi');

-- family_group_id RED (TK-F).
select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2097-2098','child_first_name','Test','child_last_name','FG',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000005',
      'family_group_id', gen_random_uuid()::text))$$,
  'P0001','gecersiz_girdi','save_application family_group_id KABUL ETMEZ (TK-F)');                                              -- 63

-- ════════════════════════════════════════════════════════════════════
-- save_application v2 — SE rıza geri çekme (§4.2, TK-G).
-- ════════════════════════════════════════════════════════════════════
insert into t98_app values ('se1', (
  select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'period','2097-2098','child_first_name','Test','child_last_name','SE',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000006',
    'lottery_position','dogrudan','position_reason_code','ozel_egitim',
    'special_education', true, 'consent_health_data', true))
));
select ok(
  (select lottery_position='dogrudan' and position_reason_code='ozel_egitim' and special_education and consent_health_data
   from applications where id=(select id from t98_app where name='se1')),
  'SE olusum: dogrudan/ozel_egitim + special_education=true + consent_health_data=true -> basarili');                          -- 64

select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'application_id',(select id::text from t98_app where name='se1'),
    'period','2097-2098','child_first_name','Test','child_last_name','SE',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000006',
    'lottery_position','dogrudan','position_reason_code','ozel_egitim',
    'special_education', true, 'consent_health_data', false));

select ok(
  (select not special_education and lottery_position='havuz' and position_reason_code is null and not consent_health_data
   from applications where id=(select id from t98_app where name='se1')),
  'SE rıza geri cekme: consent_health_data=false yazilinca special_education OTOMATIK false + konum havuz''a (istemcinin gonderdigi true/dogrudan/ozel_egitim YOK SAYILDI)'); -- 65

select isnt_empty(
  $$select 1 from audit_log where action='application.updated' and entity_type='application'
    and entity_id=(select id from t98_app where name='se1') and (diff->>'se_auto_withdrawn')='true'$$,
  'audit_log: se_auto_withdrawn=true diff notu yazildi');                                                                       -- 66

-- Düzeltme turu 1 (B1, YÜKSEK) — SE geri çekme otomasyonu age_group_key_
-- override'ı da null'lamalı, aksi hâlde CHECK (yalnız 'dogrudan'da dolabilir)
-- ham 23514 ile patlardı ('havuz'a düşen bir satırda override HÂLÂ dolu
-- kalırsa). Fikstür: dogrudan+ozel_egitim+SE+override dolu bir başvuru.
insert into t98_app values ('se2', (
  select public.save_application(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'period','2097-2098','child_first_name','Test','child_last_name','SE2',
    'birth_date', (current_date - interval '3 years')::date::text,
    'guardian_name','Veli','guardian_phone','05550000007',
    'lottery_position','dogrudan','position_reason_code','ozel_egitim',
    'age_group_key_override','bes_yas',
    'special_education', true, 'consent_health_data', true))
));
select ok(
  (select age_group_key_override='bes_yas' and special_education
   from applications where id=(select id from t98_app where name='se2')),
  'B1 fikstur: dogrudan/ozel_egitim + override dolu + SE true -> basarili olusum');

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id',(select id::text from t98_app where name='se2'),
      'period','2097-2098','child_first_name','Test','child_last_name','SE2',
      'birth_date', (current_date - interval '3 years')::date::text,
      'guardian_name','Veli','guardian_phone','05550000007',
      'lottery_position','dogrudan','position_reason_code','ozel_egitim',
      'age_group_key_override','bes_yas',
      'special_education', true, 'consent_health_data', false))$$,
  'B1: consent_health_data=false + override HALA gonderilmis -> HATA YOK (ham 23514 patlamaz)');

select ok(
  (select not special_education and lottery_position='havuz' and position_reason_code is null
     and age_group_key_override is null
   from applications where id=(select id from t98_app where name='se2')),
  'B1: SE geri cekme otomasyonu age_group_key_override''i da null''ladi (konum havuz''a dustugunde override kalinti birakmiyor)');

-- ════════════════════════════════════════════════════════════════════
-- save_application v2 — kura_kilitli genişlemesi (locked dahil).
-- ════════════════════════════════════════════════════════════════════
reset role;
insert into lotteries (organization_id, period, title, quota, status, created_by) values
  ('98101010-1010-1010-1010-101010101011','2096-2097','A98 Kilitli Kura', 5, 'locked', 'aaaaaa98-0000-0000-0000-000000000001');
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('98401000-0000-0000-0000-000000000008','98101010-1010-1010-1010-101010101011','2096-2097','Cocuk98','Kilitli','2023-05-01','Veli98 K','05559800008');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'period','2096-2097','child_first_name','X','child_last_name','Y',
      'birth_date','2023-01-01','guardian_name','Veli','guardian_phone','05550000000'))$$,
  'P0001','kura_kilitli','locked donemine YENI basvuru -> kura_kilitli (genisleme)');                                           -- 67

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000008',
      'period','2096-2097','child_first_name','Cocuk98','child_last_name','Kilitli',
      'birth_date','2023-05-01','guardian_name','Veli98 K','guardian_phone','05559800008'))$$,
  'P0001','kura_kilitli','locked donemindeki basvuru guncellenemez -> kura_kilitli (genisleme)');                               -- 68

-- G41 Görev 10 (§5.7) — locked donemde withdraw ARTIK REDDEDİLMEZ: yalnız
-- `withdrawn_after_lock:=true` bayrağı yazılır, status/payload DEĞİŞMEZ
-- (bu satırın eski beklentisi — "kura_kilitli" — Görev 9'un devrettiği,
-- Görev 10'un ÇÖZDÜĞÜ tam senaryoydu; kilit-sonrası vazgeçmenin TAM
-- kapsamı 98_g41_akis_d.sql'de test edilir, burada yalnız Görev 7'nin
-- ESKİ iddiasının artık GEÇERSİZ olduğu + YENİ davranışın temel şekli
-- kanıtlanır).
select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','98401000-0000-0000-0000-000000000008'))$$,
  'locked donemindeki basvuru ARTIK reddedilmeden geri cekilebilir (G41 Gorev 10, kilit sonrasi vazgecme)');                    -- 69

select ok(
  (select withdrawn_after_lock and status='pending'
   from applications where id='98401000-0000-0000-0000-000000000008'),
  'locked withdraw: withdrawn_after_lock=true, status DEGISMEDI (hala pending)');                                               -- 69b

reset role;

-- ════════════════════════════════════════════════════════════════════
-- save_family_group — üç kapı + create/join/leave/update/delete.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
-- Y5-4b: "teacher save_family_group cagiramaz" (70) teacher üyeliğiyle birlikte kalktı.
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Çapraz-org — B98'in başvurusu A98 org kimliğiyle -> basvuru_bulunamadi.
select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','create',
      'application_id','98401000-0000-0000-0000-000000000009'))$$,
  'P0001','basvuru_bulunamadi','baska org''un basvurusu bu org kimligiyle -> basvuru_bulunamadi');                              -- 71

-- create — grup + İLK ÜYE BAĞLAMA AYNI transaction'da (kontrolör eki i).
create temporary table t98_group (name text primary key, id uuid);
insert into t98_group values ('g1', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011','action','create',
    'application_id','98401000-0000-0000-0000-000000000001',
    'draw_together', true, 'class_preference', 'ayni'))
));

select ok((select id is not null from t98_group where name='g1'), 'save_family_group create: uuid dondu');                     -- 72

select is(
  (select family_group_id from applications where id='98401000-0000-0000-0000-000000000001'),
  (select id from t98_group where name='g1'),
  'create: application.family_group_id AYNI transaction''da baglandi');                                                        -- 73

select ok(
  (select draw_together and class_preference='ayni' from application_family_groups
   where id=(select id from t98_group where name='g1')),
  'create: grup satiri draw_together/class_preference dogru yazildi');                                                          -- 74

select isnt_empty(
  $$select 1 from audit_log where action='family_group.saved' and entity_type='application_family_group'
    and entity_id=(select id from t98_group where name='g1') and (diff->>'action')='create'$$,
  'audit_log''a family_group.saved (create) yazildi');                                                                          -- 75

-- zaten_grupta.
select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','create',
      'application_id','98401000-0000-0000-0000-000000000001'))$$,
  'P0001','zaten_grupta','zaten grupta olan basvuru ile create -> zaten_grupta');                                               -- 76

-- join — ikinci üye.
select is(
  (select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','join',
      'family_group_id',(select id::text from t98_group where name='g1'),
      'application_id','98401000-0000-0000-0000-000000000002'))),
  (select id from t98_group where name='g1'),
  'join: AYNI grup id doner');                                                                                                  -- 77

select is(
  (select count(*)::int from applications where family_group_id=(select id from t98_group where name='g1')),
  2, 'join sonrasi: grupta 2 uye');                                                                                             -- 78

select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','join',
      'family_group_id',(select id::text from t98_group where name='g1'),
      'application_id','98401000-0000-0000-0000-000000000002'))$$,
  'P0001','zaten_grupta','zaten grupta olan basvuru ile join -> zaten_grupta');                                                 -- 79

-- leave — 2 üyeli gruptan biri ayrılır: grup KALIR.
select public.save_family_group(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011','action','leave',
  'application_id','98401000-0000-0000-0000-000000000002'));

select ok(
  (select family_group_id is null from applications where id='98401000-0000-0000-0000-000000000002'),
  'leave: ayrilan basvurunun family_group_id null oldu');                                                                       -- 80

select isnt_empty(
  $$select 1 from application_family_groups where id=(select id from t98_group where name='g1')$$,
  'leave (K4 esi #82): grup HALA 1 uyeli oldugundan SATIR SILINMEDI');                                                          -- 81

-- leave — SON üye de ayrılır: grup SİLİNİR (kontrolör eki i).
select public.save_family_group(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011','action','leave',
  'application_id','98401000-0000-0000-0000-000000000001'));

select is_empty(
  $$select 1 from application_family_groups where id=(select id from t98_group where name='g1')$$,
  'leave: SON uye ayrilinca grup satiri SILINDI');                                                                              -- 82

-- delete — 2 üyeli grup, action=delete -> ikisi de temizlenir + grup gider.
insert into t98_group values ('g2', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011','action','create',
    'application_id','98401000-0000-0000-0000-000000000003'))
));
select public.save_family_group(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011','action','join',
  'family_group_id',(select id::text from t98_group where name='g2'),
  'application_id','98401000-0000-0000-0000-000000000004'));

select public.save_family_group(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011','action','delete',
  'family_group_id',(select id::text from t98_group where name='g2')));

select is(
  (select count(*)::int from applications
   where id in ('98401000-0000-0000-0000-000000000003','98401000-0000-0000-0000-000000000004')
     and family_group_id is null),
  2, 'delete: IKI uyenin de family_group_id null oldu');                                                                        -- 83

select is_empty(
  $$select 1 from application_family_groups where id=(select id from t98_group where name='g2')$$,
  'delete: grup satiri SILINDI');                                                                                               -- 84

-- update.
insert into t98_group values ('g3', (
  select public.save_family_group(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011','action','create',
    'application_id','98401000-0000-0000-0000-000000000003',
    'draw_together', true, 'class_preference', 'ayni'))
));
select public.save_family_group(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011','action','update',
  'family_group_id',(select id::text from t98_group where name='g3'),
  'draw_together', false, 'class_preference', 'ayri', 'note', 'guncellendi'));

select ok(
  (select not draw_together and class_preference='ayri' and note='guncellendi'
   from application_family_groups where id=(select id from t98_group where name='g3')),
  'update: draw_together/class_preference/note GERCEKTEN degisti');                                                             -- 85

-- kura_kilitli — locked dönemdeki başvuru ile family_group.
reset role;
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('98401000-0000-0000-0000-000000000010','98101010-1010-1010-1010-101010101011','2096-2097','Cocuk98','Kilitli2','2023-06-01','Veli98 K2','05559800010');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','create',
      'application_id','98401000-0000-0000-0000-000000000010'))$$,
  'P0001','kura_kilitli','locked donemdeki basvuru ile family_group create -> kura_kilitli');                                   -- 86

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Düzeltme turu 1 (B9) — join dönem eşleşmesi + aile_grubu_bulunamadi +
-- lokasyon kapısı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

reset role;
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('98401000-0000-0000-0000-000000000011','98101010-1010-1010-1010-101010101011','1990-1991','Cocuk98','FarkliDonem','2023-01-11','Veli98 11','05559800011');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','join',
      'family_group_id','%s','application_id','98401000-0000-0000-0000-000000000011'))$$,
    (select id::text from t98_group where name='g3')),
  'P0001','gecersiz_girdi','B9: farkli donemli basvuru ile join -> gecersiz_girdi (grup 2098-2099, basvuru 1990-1991)');

select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','join',
      'family_group_id', gen_random_uuid()::text, 'application_id','98401000-0000-0000-0000-000000000011'))$$,
  'P0001','aile_grubu_bulunamadi','B9: var olmayan family_group_id ile join -> aile_grubu_bulunamadi');

select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','update',
      'family_group_id', gen_random_uuid()::text))$$,
  'P0001','aile_grubu_bulunamadi','B9: var olmayan family_group_id ile update -> aile_grubu_bulunamadi');

select throws_ok(
  $$select public.save_family_group(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','delete',
      'family_group_id', gen_random_uuid()::text))$$,
  'P0001','aile_grubu_bulunamadi','B9: var olmayan family_group_id ile delete -> aile_grubu_bulunamadi');

-- Lokasyon kapısı (B9 + B15-i ortak fikstür): org A98'e ikinci lokasyon +
-- bir admin + Kampus2'de bir başvuru. Y5-4: kampüs–hesap eşlemesi kalktı —
-- admin okulun BÜTÜN kampüslerini görür; atama satırı yazılmaz, B9 ve
-- B15-i olumluya çevrildi.
reset role;
insert into locations (id, organization_id, name) values
  ('98521000-0000-0000-0000-000000000001','98101010-1010-1010-1010-101010101011','Kampus2 A98');

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','eeeeee98-0000-0000-0000-000000000001','authenticated','authenticated','admin-a98@test.local', now());
insert into organization_members (organization_id, user_id, role, status) values
  ('98101010-1010-1010-1010-101010101011','eeeeee98-0000-0000-0000-000000000001','admin','active');

insert into applications (id, organization_id, location_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('98401000-0000-0000-0000-000000000012','98101010-1010-1010-1010-101010101011','98521000-0000-0000-0000-000000000001','2098-2099','Cocuk98','Kampus2','2023-01-12','Veli98 12','05559800012');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee98-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.save_family_group(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011','action','create',
    'application_id','98401000-0000-0000-0000-000000000012'));

select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

reset role;
select ok(
  (select family_group_id is not null from applications where id='98401000-0000-0000-0000-000000000012'),
  'Y5-4 kampus B9: admin okulun obur kampusundeki (Kampus2) basvuru ile family_group create eder (basvuru gruba baglandi)');

-- ════════════════════════════════════════════════════════════════════
-- save_class_request — üç kapı + kanonik sıra + upsert/tekrar + delete +
-- kura_kilitli.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
-- Y5-4b: "teacher save_class_request cagiramaz" (87) teacher üyeliğiyle birlikte kalktı.
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Kanonik sıra: TERS sırayla çağrılır (0004 > 0003), RPC kendisi sıralar.
create temporary table t98_req (name text primary key, id uuid);
insert into t98_req values ('r1', (
  select public.save_class_request(jsonb_build_object(
    'organization_id','98101010-1010-1010-1010-101010101011',
    'application_id','98401000-0000-0000-0000-000000000004',
    'other_application_id','98401000-0000-0000-0000-000000000003',
    'kind','ayni','source','okul'))
));

select ok(
  (select application_id='98401000-0000-0000-0000-000000000003' and other_application_id='98401000-0000-0000-0000-000000000004'
   from application_class_requests where id=(select id from t98_req where name='r1')),
  'kanonik sira: RPC KUCUK id''yi application_id''ye, BUYUK id''yi other_application_id''ye yazdi (girdi TERS oldugu halde)');  -- 88

select isnt_empty(
  $$select 1 from audit_log where action='class_request.saved' and entity_type='application_class_request'
    and (diff->>'action')='upsert'$$,
  'audit_log''a class_request.saved (upsert) yazildi');                                                                         -- 89

-- Düzeltme turu 1 (B14, kontrolör kararı) — source ANAHTARI hiç
-- gönderilmezse DDL'in kendi varsayılanıyla ('veli') hizalı yazılır.
select is(
  (select public.save_class_request(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001',
      'other_application_id','98401000-0000-0000-0000-000000000002','kind','ayri')) is not null),
  true, 'B14: source anahtari YOK -> cagri basarili');

select is(
  (select source from application_class_requests
   where application_id='98401000-0000-0000-0000-000000000001' and other_application_id='98401000-0000-0000-0000-000000000002'),
  'veli', 'B14: source anahtari YOK -> varsayilan ''veli'' (DDL kolon varsayilaniyla hizali)');

-- Tekrar (upsert) — AYNI çift, farklı kind -> güncellenir, ikinci satır YOK.
select public.save_class_request(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011',
  'application_id','98401000-0000-0000-0000-000000000003',
  'other_application_id','98401000-0000-0000-0000-000000000004',
  'kind','ayri','source','veli'));

select is(
  (select count(*)::int from application_class_requests
   where application_id='98401000-0000-0000-0000-000000000003' and other_application_id='98401000-0000-0000-0000-000000000004'),
  1, 'tekrar upsert: hala TEK satir (ikinci INSERT degil, UPDATE)');                                                            -- 90

select is(
  (select kind from application_class_requests where id=(select id from t98_req where name='r1')),
  'ayri', 'tekrar upsert: kind GUNCELLENDI (ayni->ayri)');                                                                      -- 91

-- Cross-period reddi.
select throws_ok(
  $$select public.save_class_request(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001',
      'other_application_id','98401000-0000-0000-0000-000000000008','kind','ayni'))$$,
  'P0001','gecersiz_girdi','farkli donemli iki basvuru arasinda talep -> gecersiz_girdi');                                      -- 92

-- kura_kilitli.
select throws_ok(
  $$select public.save_class_request(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000008',
      'other_application_id','98401000-0000-0000-0000-000000000010','kind','ayni'))$$,
  'P0001','kura_kilitli','locked donemindeki iki basvuru arasinda talep -> kura_kilitli');                                      -- 93

-- delete.
select public.save_class_request(jsonb_build_object(
  'organization_id','98101010-1010-1010-1010-101010101011','action','delete',
  'application_id','98401000-0000-0000-0000-000000000003',
  'other_application_id','98401000-0000-0000-0000-000000000004'));

select is_empty(
  $$select 1 from application_class_requests
    where application_id='98401000-0000-0000-0000-000000000003' and other_application_id='98401000-0000-0000-0000-000000000004'$$,
  'delete: talep satiri SILINDI');                                                                                              -- 94

select lives_ok(
  $$select public.save_class_request(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011','action','delete',
      'application_id','98401000-0000-0000-0000-000000000003',
      'other_application_id','98401000-0000-0000-0000-000000000004'))$$,
  'delete: var olmayan satirda IDEMPOTENT (hata YOK)');                                                                         -- 95

reset role;

-- ════════════════════════════════════════════════════════════════════
-- get_entry_card — yetki negatifi + boş sonuç + dolu dal.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
-- Y5-4b: "teacher get_entry_card cagiramaz" (96) teacher üyeliğiyle birlikte kalktı.
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Düzeltme turu 1 (B3, kontrolör kararı) — AÇIK aal2 kapısı. (Y3-4a, 2026-11-14): kapı
-- sabit AÇIK (MFA yardımcısı sabit false döner); faktörlü owner aal1'de de get_entry_card'ı
-- çağırır, iki iddia da (aal1 ve aal2) başarılıdır. GEÇİCİ verified TOTP faktörü fikstürü
-- KALIR (iddianın anlamı "faktörlü kullanıcı aal1'de kapıdan geçer"dir) — sonrasında SİLİNİR,
-- dosyanın geri kalanı aaaaaa98'in "faktörsüz -> aal1 bypass" varsayımına GÜVENİR.
reset role;
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('98301010-0000-0000-0000-000000000001','aaaaaa98-0000-0000-0000-000000000001',
        'Test TOTP A98','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-A98');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select lives_ok(
  $$select public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001'))$$,
  'B3: owner (faktorlu) aal1 JWT ile get_entry_card BASARILI (MFA kapisi sabit acik)');

select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select lives_ok(
  $$select public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001'))$$,
  'K4 esi (B3): aal2 JWT ile get_entry_card BASARILI (aal2 kapisi GECER)');

reset role;
delete from auth.mfa_factors where id='98301010-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.get_entry_card(jsonb_build_object('organization_id','98101010-1010-1010-1010-101010101011'))$$,
  'P0001','gecersiz_girdi','application_id/lottery_id ikisi de yok -> gecersiz_girdi');                                         -- 97

select throws_ok(
  $$select public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001',
      'lottery_id',(select id::text from t98_lottery where name='draft')))$$,
  'P0001','gecersiz_girdi','application_id/lottery_id IKISI de VERILMIS -> gecersiz_girdi');                                    -- 98

-- Boş sonuç (TK-I) — entries hiç üretilmedi (Görev 9 henüz yazmadı).
select is(
  (select public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001'))),
  jsonb_build_object('entries', '[]'::jsonb),
  'get_entry_card (tekil): entries yok -> {"entries":[]} (hata YOK, TK-I)');                                                    -- 99

select is(
  (select public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='draft')))),
  jsonb_build_object('entries', '[]'::jsonb),
  'get_entry_card (toplu): entries yok -> {"entries":[]} (hata YOK, TK-I)');                                                    -- 100

select is(
  (select count(*)::int from audit_log where action='pii.viewed' and entity_type='application'),
  0, 'bos sonuc dalinda audit pii.viewed YAZILMADI (gercek PII gosterilmedi)');                                                 -- 101

-- Dolu dal — superuser fikstürüyle senkron bir entry (Görev 9 emsali).
reset role;
insert into lottery_entries (
  id, organization_id, lottery_id, application_id, candidate_no, age_group_key, position,
  tier_index, gender, age_months, age_bucket, name_commitment, se_commitment, initials
) values (
  '98701000-0000-0000-0000-000000000001','98101010-1010-1010-1010-101010101011',
  (select id from t98_lottery where name='draft'), '98401000-0000-0000-0000-000000000001',
  1, 'bes_yas', 'havuz', 0, 'unspecified', 60, 'buyuk', 'a', 'b', 'C.'
);
insert into lottery_entry_secrets (organization_id, entry_id, nonce, access_code, special_education) values
  ('98101010-1010-1010-1010-101010101011','98701000-0000-0000-0000-000000000001','0123456789abcdef','ABCDEFGH', false);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'application_id','98401000-0000-0000-0000-000000000001'))),
  jsonb_build_object('entries', jsonb_build_array(jsonb_build_object(
    'application_id','98401000-0000-0000-0000-000000000001','candidate_no',1,
    'age_group_key','bes_yas','position','havuz','nonce','0123456789abcdef','access_code','ABCDEFGH'
  ))),
  'get_entry_card (tekil, dolu): nonce+erisim kodu dogru dondu');                                                               -- 102

select isnt_empty(
  $$select 1 from audit_log where action='pii.viewed' and entity_type='application'
    and entity_id='98401000-0000-0000-0000-000000000001' and (diff->>'field')='entry_card'$$,
  'dolu dalda audit pii.viewed {field:entry_card} yazildi');                                                                    -- 103

select is(
  (select jsonb_array_length((public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t98_lottery where name='draft'))))->'entries')),
  1, 'get_entry_card (toplu, dolu): AYNI entry lottery_id uzerinden de gorunur');                                               -- 104

-- Düzeltme turu 1 (B15-i) — lokasyon kapısı (B9'un Kampus2 admin fikstürü
-- yeniden kullanılır). Y5-4: admin Kampus2 kurasının kartını da alır; olumlu
-- sonucun boş kümeden geçmemesi için Kampus2 kurasına bir entry kurulur.
reset role;
insert into lotteries (id, organization_id, location_id, period, title, quota, status, created_by) values
  ('98901000-0000-0000-0000-000000000098','98101010-1010-1010-1010-101010101011','98521000-0000-0000-0000-000000000001',
   '2059-2060','A98 Kampus2 Kura', 5, 'draft', 'aaaaaa98-0000-0000-0000-000000000001');
insert into lottery_entries (
  id, organization_id, lottery_id, application_id, candidate_no, age_group_key, position,
  tier_index, gender, age_months, age_bucket, name_commitment, se_commitment, initials
) values (
  '98701000-0000-0000-0000-000000000098','98101010-1010-1010-1010-101010101011',
  '98901000-0000-0000-0000-000000000098', '98401000-0000-0000-0000-000000000012',
  1, 'bes_yas', 'havuz', 0, 'unspecified', 60, 'buyuk', 'a', 'b', 'C.'
);
insert into lottery_entry_secrets (organization_id, entry_id, nonce, access_code, special_education) values
  ('98101010-1010-1010-1010-101010101011','98701000-0000-0000-0000-000000000098','fedcba9876543210','KAMPUS2X', false);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee98-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  jsonb_array_length((public.get_entry_card(jsonb_build_object(
      'organization_id','98101010-1010-1010-1010-101010101011',
      'lottery_id','98901000-0000-0000-0000-000000000098')))->'entries'),
  1, 'Y5-4 kampus B15-i: admin okulun obur kampusundeki (Kampus2) kuranin entry_card''ini alir (1 entry)');
select set_config('request.jwt.claims','{"sub":"aaaaaa98-0000-0000-0000-000000000001","role":"authenticated"}', true);

reset role;

-- ════════════════════════════════════════════════════════════════════
-- ACL — anon HİÇ çağıramaz (dört yeni/değişmiş RPC).
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select throws_ok(
  $$select public.save_family_group(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function save_family_group',
  'anon rolune save_family_group icin EXECUTE yok');                                                                            -- 105
select throws_ok(
  $$select public.save_class_request(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function save_class_request',
  'anon rolune save_class_request icin EXECUTE yok');                                                                           -- 106
select throws_ok(
  $$select public.get_entry_card(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function get_entry_card',
  'anon rolune get_entry_card icin EXECUTE yok');                                                                               -- 107
reset role;

select function_privs_are('public','save_family_group', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune save_family_group icin EXECUTE VAR');                                                                   -- 108
select function_privs_are('public','save_class_request', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune save_class_request icin EXECUTE VAR');                                                                  -- 109
select function_privs_are('public','get_entry_card', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune get_entry_card icin EXECUTE VAR');                                                                      -- 110

select * from finish();
rollback;
