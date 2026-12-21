begin;
create extension if not exists pgtap with schema extensions;
select plan(16); -- Y5-3: 21→21 — accounting69 child/guardian_phone olumlusu (3) yetkisiz'e çevrildi; o çağrı artık audit satırı yazmadığı için sayaçlar (4, 6, 11) bir azaldı · Y5-4b: 21→16 — rol dışı üyelik süpürmesi: muhasebe / öğretmen / veli üyelikleri ve (3), (7), (8), (9), (21) silindi

-- G26 Bölüm 2 — `log_pii_view` RPC bekçileri. Kaynak: G26 görev kartı S2
-- (Opus), 20260818130000_g26_maskeleme_log.sql. İskelet: 55_driver_rpc.sql
-- Kurulum bölümü (org/rol kurulum kalıbı), 68_g26_erisim_grant.sql (başlık yorumu +
-- K4 disiplini).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in aynı
-- dosyada eşleşen POZİTİFİ var — BÖLÜM B/C'nin rol-kapısı ve girdi
-- negatifleri BÖLÜM A'nın owner/accounting pozitifleriyle eşleşir; ACL
-- negatifi (anon) BÖLÜM E'nin authenticated/service_role pozitifleriyle
-- eşleşir.
--
-- UUID öneki disiplini (dosya no 69): org A '69101010-1010-1010-1010-
-- 101010101011', org B (çapraz-kiracı hedefi) '69101010-1010-1010-1010-
-- 101010101012'. location_id kolonları YAZILMAZ — set_location_id_default
-- trigger'ı (20260812100000:143-170) org'un tek aktif lokasyonundan
-- (org_default_location trigger'ıyla organizations insert'inde otomatik
-- açılan "Merkez") doldurur (68_g26_erisim_grant.sql Fikstür eki bölümü İLE AYNI
-- kalıp).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- Org A69: ownerA69(owner) (Y5-4b: accountingA69 / teacherA69 / parentA69
-- kalktı). Org B69: ownerB69(owner) — çapraz-kiracı hedefi.
-- childA69: org A69'a ait tek çocuk. staffA69: org A69'a ait tek personel.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa69-0000-0000-0000-000000000001','authenticated','authenticated','owner-a69@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee69-0000-0000-0000-000000000001','authenticated','authenticated','owner-b69@test.local', now());

insert into organizations (id, name, slug) values
  ('69101010-1010-1010-1010-101010101011','Okul A69','okul-a69-test'),
  ('69101010-1010-1010-1010-101010101012','Okul B69','okul-b69-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('69101010-1010-1010-1010-101010101011','aaaaaa69-0000-0000-0000-000000000001','owner','active'),
  ('69101010-1010-1010-1010-101010101012','eeeeee69-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('69401000-0000-0000-0000-000000000001','69101010-1010-1010-1010-101010101011','Cocuk69','Maskeleme','2023-01-01');

insert into staff_members (id, organization_id, name, role, default_shift, active) values
  ('69901000-0000-0000-0000-000000000001','69101010-1010-1010-1010-101010101011','Personel69','idari','tam-gun',true);

-- G80: guardian fikstürü — katalog genişlemesi (guardian × phone/email) testleri için.
insert into guardians (id, organization_id, full_name, phone, email) values
  ('69501000-0000-0000-0000-000000000001','69101010-1010-1010-1010-101010101011','Veli69 Bir','05551069001','veli69@test.local');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — Pozitifler (rol kapısından geçenler; her başarılı çağrı
-- audit_log'a TAM OLARAK bir satır ekler — ardışık sayaç kontrolüyle).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','child','69401000-0000-0000-0000-000000000001','guardian_phone')$$,
  'log_pii_view: owner69 child/guardian_phone icin hatasiz doner');                                                                     -- 1
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='69101010-1010-1010-1010-101010101011' and action='pii.viewed'),
  1, 'log_pii_view: owner69 cagrisi sonrasi audit_log pii.viewed 1 satira cikti');                                                       -- 2

-- Y5-4b: (3) accounting69 rol kapısı iddiası silindi; (4) sayaç sigortası kalır.

select is(
  (select count(*)::int from audit_log where organization_id='69101010-1010-1010-1010-101010101011' and action='pii.viewed'),
  1, 'log_pii_view: audit_log pii.viewed hala 1 (Y5-4b: accounting69 cagrisi silindi)');                                                 -- 4

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','staff_member','69901000-0000-0000-0000-000000000001','phone')$$,
  'log_pii_view: owner69 staff_member/phone icin hatasiz doner');                                                                        -- 5
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='69101010-1010-1010-1010-101010101011' and action='pii.viewed'),
  2, 'log_pii_view: owner69 staff_member cagrisi sonrasi audit_log pii.viewed 2 satira cikti');                                          -- 6

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — Negatifler (rol kapısı + satır guard'ı) — HİÇBİRİ yeni
-- audit_log satırı ÜRETMEMELİ (aşağıda BÖLÜM C sonunda toplu doğrulanır).
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: (7) parent69, (8) teacher69, (9) accounting69 rol kapısı iddiaları silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101012','child','69401000-0000-0000-0000-000000000001','guardian_phone')$$,
  'P0001', 'yetkisiz', 'log_pii_view: ownerB69, A69 nin cocugu icin yetkisiz duser (capraz-kiraci satir guard''i)');                      -- 10
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='69101010-1010-1010-1010-101010101011' and action='pii.viewed'),
  2, 'log_pii_view: BOLUM B nin basarisiz cagrisi audit_log a HICBIR satir eklemedi (hala 2)');                                          -- 11

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — Negatifler (kapalı girdi listesi — 'gecersiz_girdi').
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','guardian','69401000-0000-0000-0000-000000000001','guardian_phone')$$,
  'P0001', 'gecersiz_girdi', 'log_pii_view: entity_type=guardian kapali girdi listesinde yok, gecersiz_girdi');                          -- 12
select throws_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','child','69401000-0000-0000-0000-000000000001','phone')$$,
  'P0001', 'gecersiz_girdi', 'log_pii_view: (child,phone) yanlis eslesme, gecersiz_girdi');                                              -- 13
reset role;

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — Veri-minimizasyonu çapası (diff YALNIZ entity_type + field
-- taşır — okunan DEĞER/ad/telefon/maske hiçbir zaman yazılmaz).
-- ════════════════════════════════════════════════════════════════════

select results_eq(
  $$select array(select jsonb_object_keys(diff) order by 1)
      from audit_log
     where organization_id = '69101010-1010-1010-1010-101010101011'
       and action = 'pii.viewed'
       and entity_id = '69401000-0000-0000-0000-000000000001'
     limit 1$$,
  $$values (array['entity_type','field']::text[])$$,
  'log_pii_view: diff YALNIZ entity_type ve field anahtarlarini tasir (okunan deger/ad/telefon SIZMAZ)');                                -- 14

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM E — ACL kilidi (anon=false, authenticated=true, service_role=true).
-- ════════════════════════════════════════════════════════════════════

select is(has_function_privilege('anon','public.log_pii_view(uuid,text,uuid,text)','execute'),
  false, 'ACL: anon log_pii_view cagiramaz');                                                                                            -- 15
select is(has_function_privilege('authenticated','public.log_pii_view(uuid,text,uuid,text)','execute'),
  true, 'ACL: authenticated log_pii_view cagirabilir');                                                                                  -- 16
select is(has_function_privilege('service_role','public.log_pii_view(uuid,text,uuid,text)','execute'),
  true, 'ACL: service_role log_pii_view cagirabilir');                                                                                   -- 17

-- ════════════════════════════════════════════════════════════════════
-- BOLUM F — N3: HICBIR org a uye olmayan kullanici (rol cozumu bos -> ''
-- coalesce). Kapi sirasi: kapali girdi listesi rol kapisindan ONCE calisir
-- (20260818130000_g26_maskeleme_log.sql:45-70), bu yuzden GECERLI bir
-- (entity_type, field) cifti verilir ki hata gecersiz_girdi DEGIL yetkisiz
-- olsun. K4 eslesen pozitifi: BOLUM A'nin owner/accounting pozitifleri
-- (satir 60-91) ve rol kapisi negatifleri BOLUM B (satir 98-128).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','ffffff69-0000-0000-0000-000000000001','authenticated','authenticated','uyeliksiz-69@test.local', now());
-- organization_members satiri KESINLIKLE YAZILMAZ (testin ozu budur) —
-- current_role(p_org) hicbir eslesen satir bulamaz, v_role coalesce ile
-- '' olur, rol kapisindaki role_can('', ...) cagrilari hepsi false doner.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','child','69401000-0000-0000-0000-000000000001','guardian_phone')$$,
  'P0001', 'yetkisiz', 'N3: hic uye olmadigi org ile log_pii_view yetkisiz');                                                            -- 18
reset role;

-- ════════════════════════════════════════════════════════════════════
-- BOLUM G — G80: katalog genisledi ('guardian' -> phone/email, 'child' -> contact_phone).
-- K4 eslesen pozitifi BOLUM A (satir 60-91, owner69); rol kapisi negatifi BOLUM B
-- (satir 98-128, teacher69/parent69 -> org.admin degil) — Y5-4b: o negatifler silindi.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','guardian','69501000-0000-0000-0000-000000000001','phone')$$,
  'G80: owner69 guardian/phone icin hatasiz doner (katalog genisledi)');                                                                 -- 19
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa69-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.log_pii_view('69101010-1010-1010-1010-101010101011','child','69401000-0000-0000-0000-000000000001','contact_phone')$$,
  'G80: owner69 child/contact_phone icin hatasiz doner (katalog genisledi)');                                                            -- 20
reset role;

-- Y5-4b: (21) teacher69 guardian rol kapısı iddiası silindi.

select * from finish();
rollback;
