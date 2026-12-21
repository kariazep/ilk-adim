begin;
create extension if not exists pgtap with schema extensions;
select plan(31); -- Y5-4b: 37→31 — Teacher A (31, 32, 33, 35, 36) ve Parent A (34) iddiaları ile iki rol dışı üyelik kalktı · Y5-3: 37→37 — öğretmen ÖBF olumlusu (32) yetkisiz'e çevrildi; (33) başka sınıf denemesi bulunamadi yerine rol kapısında yetkisiz bekler

-- G46 Dalga A Görev A2 — contract_terms + save_contract_terms + get_registration_form_data +
-- kayit_belgesi log türü + log_pii_view guardian dalı. Kaynak: 20260912100000/110000/120000.
-- Fikstür biçimi 103_g45_faz3.sql:32-70; JWT kalıbı 101_g45_uyum.sql:122-123.
-- UUID öneki 108: org A '10810101-…-0001', org B '10810101-…-0002'.
-- Fikstür (Y5-4b): A ve B okullarında birer kurucu; öğretmen ve veli üyelikleri kalktı.

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa108-0000-0000-0000-000000000001','authenticated','authenticated','owner-a108@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaa108-0000-0000-0000-000000000002','authenticated','authenticated','owner-b108@test.local', now());

insert into organizations (id, name, slug, city) values
  ('10810101-0000-0000-0000-000000000001','Okul A108','okul-a108-test','Ankara'),
  ('10810101-0000-0000-0000-000000000002','Okul B108','okul-b108-test','İzmir');

insert into organization_members (organization_id, user_id, role) values
  ('10810101-0000-0000-0000-000000000001','aaaaa108-0000-0000-0000-000000000001','owner'),
  ('10810101-0000-0000-0000-000000000002','aaaaa108-0000-0000-0000-000000000002','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('10810201-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Sinif108A','2026-2027'),
  ('10810201-0000-0000-0000-000000000002','10810101-0000-0000-0000-000000000001','Sinif108B','2026-2027'),
  ('10810201-0000-0000-0000-000000000003','10810101-0000-0000-0000-000000000002','Sinif108X','2026-2027');

insert into service_routes (id, organization_id, name, plate, active) values
  ('10810b01-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Hat108','06 ABC 108',true);

-- C1: sınıf A, servisli, anne+baba, onaylı kişi, sağlık profili, GEÇERLİ rıza, faturalı.
-- C2: sınıf B, C1 ile aynı anne (kardeş), rızası İPTAL, faturasız.
-- C3: sınıf A, rızası BAYAT (text_version eski).  D1: org B.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, enrollment_date, service_route_id) values
  ('10810301-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000001','Cocuk108','Bir','2022-03-01', current_date, '10810b01-0000-0000-0000-000000000001'),
  ('10810301-0000-0000-0000-000000000002','10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000002','Cocuk108','Iki','2020-05-01', current_date, null),
  ('10810301-0000-0000-0000-000000000003','10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000001','Cocuk108','Uc','2022-07-01', current_date, null),
  ('10810301-0000-0000-0000-000000000004','10810101-0000-0000-0000-000000000002','10810201-0000-0000-0000-000000000003','Cocuk108','Dort','2022-01-01', current_date, null);

insert into guardians (id, organization_id, full_name, phone, email, address, occupation, national_id) values
  ('10810401-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Anne108 Bir','05551080001','anne108@test.local','Adres 108','Ogretmen','10000000146'),
  ('10810401-0000-0000-0000-000000000002','10810101-0000-0000-0000-000000000001','Baba108 Bir','05551080002',null,null,null,null),
  ('10810401-0000-0000-0000-000000000003','10810101-0000-0000-0000-000000000002','Veli108 Dort','05551080003',null,null,null,null);

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_emergency_contact, emergency_priority) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810401-0000-0000-0000-000000000001','anne',true,false,null),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810401-0000-0000-0000-000000000002','baba',false,true,1),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000002','10810401-0000-0000-0000-000000000001','anne',true,false,null),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000003','10810401-0000-0000-0000-000000000002','baba',true,false,null),
  ('10810101-0000-0000-0000-000000000002','10810301-0000-0000-0000-000000000004','10810401-0000-0000-0000-000000000003','anne',true,false,null);

insert into child_contacts (organization_id, child_id, name, relationship, phone, can_pickup, status) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','Teyze108','Teyze','05551080009',true,'approved'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','Amca108','Amca','05551080008',false,'pending');

insert into child_health_profiles (organization_id, child_id, blood_type, allergies, illnesses) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','A+', array['fistik']::text[], array['astim']::text[]);

insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('10810101-0000-0000-0000-000000000001','health_data','v3.0-2026-09','Saglik rizasi metni 108.','aaaaa108-0000-0000-0000-000000000001');

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel, revoked_at) values
  ('10810101-0000-0000-0000-000000000001','child','10810301-0000-0000-0000-000000000001','health_data','v3.0-2026-09',true,'panel',null),
  ('10810101-0000-0000-0000-000000000001','child','10810301-0000-0000-0000-000000000002','health_data','v3.0-2026-09',true,'panel', now()),
  ('10810101-0000-0000-0000-000000000001','child','10810301-0000-0000-0000-000000000003','health_data','v1.0-eski',true,'panel',null);

insert into fee_plans (id, organization_id, name, amount, currency, period, academic_year, is_active) values
  ('10810501-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Aylik108',5000.00,'TRY','monthly',public.aktif_egitim_yili(),true);

-- Faturalar aktif eğitim yılı penceresinde (1 Ağu – 31 Tem): başlangıç yılının Eylül/Ekim/Kasım'ı.
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int, 9, 5), 5000.00,'paid'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int,10, 5), 5000.00,'pending'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int,11, 5), 5000.00,'overdue'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int,12, 5), 5000.00,'cancelled');

-- yayinlandi_at açıkça geçmişe alındı (test-determinizmi): pgTAP dosyayı TEK
-- transaction'da çalıştırır (begin;…rollback;), bu transaction boyunca now()
-- SABİTTİR — RPC'nin varsayılan `yayinlandi_at default now()` değeri bu satırla
-- aynı ana denk gelir ve assert 24'ün `order by yayinlandi_at desc, id desc`
-- sıralaması rastgele UUID karşılaştırmasına düşerdi (flaky). Üretimde ayrı
-- transaction'lar farklı now() alır; RPC/şema DEĞİŞMEDİ, yalnız bu fikstür satırı.
insert into contract_terms (organization_id, surum, icerik, created_by, yayinlandi_at) values
  ('10810101-0000-0000-0000-000000000001','2026-2027 v1', E'Ek madde bir.\nEk madde iki.','aaaaa108-0000-0000-0000-000000000001', now() - interval '1 minute');

-- ── Yapı (postgres) ────────────────────────────────────────────────
select has_table('public','contract_terms','contract_terms var');                                                     -- 1
select is((select relrowsecurity from pg_class where oid='public.contract_terms'::regclass), true, 'contract_terms RLS açık'); -- 2
select has_function('public','save_contract_terms', array['jsonb'], 'save_contract_terms(jsonb) var');              -- 3
select has_function('public','get_registration_form_data', array['jsonb'], 'get_registration_form_data(jsonb) var'); -- 4
select lives_ok($$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
  values ('10810101-0000-0000-0000-000000000001','kayit_belgesi','yazdirildi','t','h',1,'aaaaa108-0000-0000-0000-000000000001')$$,
  'CHECK kayit_belgesi kabul eder');                                                                                 -- 5
select throws_ok($$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
  values ('10810101-0000-0000-0000-000000000001','baska','yazdirildi','t','h',1,'aaaaa108-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK bilinmeyen türü reddeder');                                                                  -- 6

-- ── Owner A ────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa108-0000-0000-0000-000000000001","role":"authenticated"}';

select isnt(public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum','2026-2027 v2','icerik','Yeni madde.')), null, 'owner yeni sürüm yayımlar'); -- 7
select throws_ok($$select public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum','2026-2027 v2','icerik','x'))$$, 'P0001','surum_mevcut','aynı sürüm → surum_mevcut'); -- 8
select throws_ok($$select public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum', repeat('a',41),'icerik','x'))$$, 'P0001','gecersiz_girdi','41 karakter sürüm → gecersiz_girdi'); -- 9
select is((select count(*)::int from contract_terms where organization_id='10810101-0000-0000-0000-000000000001'), 2, 'owner iki sürümü görür (RLS org.settings)'); -- 10
select is((select count(*)::int from audit_log where action='contract_terms.published' and organization_id='10810101-0000-0000-0000-000000000001'), 1, 'audit_log contract_terms.published'); -- 11

-- EK-1 (C1): iki veli; tckn/ucret/saglik anahtarları YOK; servis.
select is((select jsonb_array_length(c->'veliler') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 2, 'EK-1: iki veli'); -- 12
select is((select (c->'veliler'->0) ? 'tckn' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), false, 'EK-1: tckn anahtarı YOK'); -- 13
select is((select (c ? 'ucret') or (c ? 'saglik_riza_durumu') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), false, 'EK-1: ucret ve saglik anahtarları YOK'); -- 14
select is((select c->>'gelis_donus' || '|' || (c->>'servis_guzergahi') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'servis|Hat108', 'EK-1: servis + güzergâh'); -- 15
select is((select jsonb_array_length(c->'teslim_yetkilileri') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 1, 'EK-1: yalnız onaylı kişi'); -- 16

-- ÖBF: C1 gecerli+dolu, C2 yok (iptal), C3 bayat; kardeş.
select is((select c->>'saglik_riza_durumu' || '|' || (c->'saglik'->>'kan_grubu') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'gecerli|A+', 'ÖBF C1: rıza geçerli, sağlık dolu'); -- 17
select is((select c->>'saglik_riza_durumu' || '|' || coalesce(c->>'saglik','null') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000002')))->'cocuklar') c), 'yok|null', 'ÖBF C2: rıza iptal → yok, sağlık null'); -- 18
select is((select c->>'saglik_riza_durumu' || '|' || coalesce(c->>'saglik','null') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000003')))->'cocuklar') c), 'bayat|null', 'ÖBF C3: eski sürüm → bayat, sağlık null'); -- 19
select is((select c->'kardesler'->0->>'ad' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'Cocuk108 Iki', 'ÖBF C1: kardeş C2 (ortak anne)'); -- 20

-- Sözleşme: tckn, ücret, özel hususlar.
select is((select c->'veliler'->0->>'tckn' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), '10000000146', 'sözleşme: birincil velinin TCKN döner'); -- 21
select is((select (c->'ucret'->'plan'->>'donem') || '|' || (c->'ucret'->>'aylik') || '|' || jsonb_array_length(c->'ucret'->'taksitler')::text || '|' || (c->'ucret'->>'toplam') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'monthly|5000.00|3|15000.00', 'sözleşme: aylık plan, 3 taksit (iptal hariç), toplam'); -- 22
select is((select c->>'ucret' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000002')))->'cocuklar') c), null, 'sözleşme C2: fatura yok → ucret null'); -- 23
select is((public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'sozlesme_ozel_hususlar'->>'surum'), '2026-2027 v2', 'sözleşme: en yeni özel hususlar sürümü'); -- 24
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000004')))$$, 'P0001','bulunamadi','başka org çocuğu listede → bulunamadi'); -- 25
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',(select jsonb_agg(gen_random_uuid()) from generate_series(1,101))))$$, 'P0001','gecersiz_girdi','101 id → gecersiz_girdi'); -- 26
select lives_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000001','guardian','10810401-0000-0000-0000-000000000001','national_id')$$, 'owner: guardian national_id log'); -- 27
select lives_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000001','guardian','10810401-0000-0000-0000-000000000001','phone')$$, 'G80: guardian x phone artik gecerli (katalog genisledi)'); -- 28
select lives_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000001','guardian','10810401-0000-0000-0000-000000000001','email')$$, 'G80: guardian x email artik gecerli (katalog genisledi)'); -- 29
select isnt(public.log_communication('10810101-0000-0000-0000-000000000001','kayit_belgesi','yazdirildi','EK-1','1 öğrenci',1), null, 'log_communication kayit_belgesi kabul'); -- 30

-- (31)-(36) Teacher A ve Parent A blokları Y5-4b'de öğretmen ve veli üyelikleriyle birlikte kalktı
-- (numaralar boş kalır).

-- ── Owner B ────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"aaaaa108-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000002','guardian','10810401-0000-0000-0000-000000000001','national_id')$$, 'P0001','yetkisiz','çapraz org guardian → yetkisiz'); -- 37

select * from finish();
rollback;
