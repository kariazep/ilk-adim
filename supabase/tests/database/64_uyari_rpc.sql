begin;
create extension if not exists pgtap with schema extensions;
select plan(111); -- Y3-5b: 121→120 — SMS şablonuna özgü #96 (500 karakter pozitifi) ve #100 (SMS belirteç reddi) düştü, #95 tip=sms reddine döndü, #73 ikiye bölünüp 73b (bildirimTipi=sms reddi) eklendi; öteki her iddia aynen ya da eşdeğeriyle · Y5-4b: 120→111 — rol dışı üyelik süpürmesi: öğretmen / veli / muhasebe üyelikleri ve rol kapısı iddiaları (34)–(36), (58)–(60), (87)–(89) silindi

-- G24 Faz 3 (yarı 1) — devamsızlık uyarı YAZMA katmanı: Ö-3 şema
-- sertleştirmesi + 3 RPC (cancel_attendance_alert/save_alert_rules/
-- save_alert_template). Kaynak: G24 Görev 3a görev kartı (Opus) §3.7.
-- İskelet: 61_bulletins_rpc.sql:1-70 (lokasyonlu iki-org fikstürü,
-- begin;…rollback;, plan(N), org-scoped sigorta), 62_uyari_sema.sql (G24
-- Görev 1'in kardeş dosyası — fikstür/UUID/temp-tablo kalıbı AYNEN),
-- 63_uyari_tarama.sql (t63_ids temp-tablo kalıbı).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI dosyada
-- eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA ve her senaryo
-- grubundan sonra org-scoped satır-sayısı sigorta assert'i VAR.
--
-- ⚠ Org A64/B64/C64'ün D7 trigger'ıyla doğan TEK varsayılan kural
-- (10-resmi_yazi-toplam) BU DOSYADA silinmez/pasifleştirilmez (kart §3.7 K4
-- notu: "bu dosyada tarama koşmuyor") — test kuralları FARKLI (esik,kanal,
-- sayım) dörtlüleriyle eklenir ki attendance_alert_rules_tekil_idx ile
-- çakışmasınlar. A64'e doğrudan eklenen ikinci kural (5-resmi_yazi-toplam),
-- "büyük çağrı"nın aynı anda bir kuralı güncelleyip ötekini pasifleştirmesini
-- mümkün kılar. Section D'nin "büyük pozitif çağrısı" org A64'ün resmi_yazi
-- varsayılan kuralını KASITLI olarak listede BIRAKMAYARAK pasifleştirir —
-- bu, kartın "listede olmayan varsayılan kural aktif=false" kabul
-- kriterinin TAM KANITIDIR.
--
-- UUID öneki (dosya no 64): kullanıcılar aaaaaa64…(owner A)/dddddd64…
-- (owner B, ayrıca owner C)/ffffff64…(admin A) — Y5-4b: teacher / parent /
-- accounting kullanıcıları kalktı; org A 64101010-…-101011,
-- org B …101012, org C (aboneliksiz) …101013; lokasyonlar 64201010-…;
-- sınıflar kullanılmaz (bu üç RPC sınıf-bağımsızdır); çocuklar 64401000-…;
-- doğrudan eklenen fikstürler: SMS şablonu 64801000-… ve A64'ün ikinci
-- kuralı 64601000-… (öteki şablon/kural satırları trigger'dan doğar ya da
-- RPC ile eklenir); uyarılar (attendance_alerts, elle INSERT) 64701000-….

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa64-0000-0000-0000-000000000001','authenticated','authenticated','owner-a64@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd64-0000-0000-0000-000000000001','authenticated','authenticated','owner-b64@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffffff64-0000-0000-0000-000000000001','authenticated','authenticated','admin-a64@test.local', now());

insert into organizations (id, name, slug) values
  ('64101010-1010-1010-1010-101010101011','Okul A64','okul-a64-test'),
  ('64101010-1010-1010-1010-101010101012','Okul B64','okul-b64-test'),
  ('64101010-1010-1010-1010-101010101013','Okul C64','okul-c64-test');

-- Otomatik "Merkez" lokasyonlarını A64/B64 için sil, sabit id'li kendi
-- lokasyonlarımızı aç (61_bulletins_rpc.sql:39-45 kalıbı AYNEN). C64'ün
-- otomatik lokasyonuna dokunulmaz (bu dosyada lokasyon testi C64'ü kullanmaz).
delete from locations where organization_id in (
  '64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012'
);
insert into locations (id, organization_id, name) values
  ('64201010-0000-0000-0000-000000000001','64101010-1010-1010-1010-101010101011','Kampus 1 A64'),
  ('64201010-0000-0000-0000-000000000002','64101010-1010-1010-1010-101010101012','Kampus B64');

insert into organization_members (organization_id, user_id, role, status) values
  ('64101010-1010-1010-1010-101010101011','aaaaaa64-0000-0000-0000-000000000001','owner','active'),
  ('64101010-1010-1010-1010-101010101011','ffffff64-0000-0000-0000-000000000001','admin','active'),
  ('64101010-1010-1010-1010-101010101012','dddddd64-0000-0000-0000-000000000001','owner','active'),
  -- owner-b64 org C64'e de owner olarak bağlı (abonelik_yok negatifi için
  -- ayrı bir kullanıcı ÜRETMEK YERİNE kartın 6-kullanıcılık listesi kullanılır).
  ('64101010-1010-1010-1010-101010101013','dddddd64-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('64401000-0000-0000-0000-000000000001','64101010-1010-1010-1010-101010101011','Cocuk64','CanceltestA','2022-01-01','active'),
  ('64401000-0000-0000-0000-000000000002','64101010-1010-1010-1010-101010101012','Cocuk64','CanceltestB','2022-01-02','active');

-- Auto-doğan şablon/kural id'lerini yakala (org_default_alert_config
-- trigger'ı organizations INSERT anında ÜÇÜ için de tetiklendi).
-- Doğrudan insert fikstürleri: tablo düzeyindeki üçlü FK iddiaları ikinci şablon tipini, büyük çağrı ikinci kuralı ister.
insert into attendance_alert_templates (id, organization_id, tip, icerik) values
  ('64801000-0000-0000-0000-000000000001','64101010-1010-1010-1010-101010101011','sms','Dogrudan fikstur');
insert into attendance_alert_rules (id, organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
select '64601000-0000-0000-0000-000000000005', '64101010-1010-1010-1010-101010101011', null, 5, 'toplam', 'resmi_yazi', t.id, true
  from attendance_alert_templates t where t.organization_id = '64101010-1010-1010-1010-101010101011' and t.tip = 'resmi_yazi';
create temporary table t64_ids as
select
  '64801000-0000-0000-0000-000000000001'::uuid as tmpl_sms_a,
  (select id from attendance_alert_templates where organization_id = '64101010-1010-1010-1010-101010101011' and tip = 'resmi_yazi') as tmpl_resmi_a,
  '64601000-0000-0000-0000-000000000005'::uuid as rule_ek_a,
  (select id from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101011' and bildirim_tipi = 'resmi_yazi' and esik_gun_sayisi = 10) as rule_resmi_a,
  (select id from attendance_alert_templates where organization_id = '64101010-1010-1010-1010-101010101012' and tip = 'resmi_yazi') as tmpl_resmi_b,
  (select id from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101012' and bildirim_tipi = 'resmi_yazi') as rule_resmi_b;
-- Aşağıdaki negatif/pozitif testlerin çoğu `set local role authenticated`
-- altında koşar (RPC'yi gerçek çağıran gibi çağırmak için) ve payload
-- inşasında bu geçici tabloyu OKUR — 08_staff_classes.sql:357 emsali AYNEN.
grant select on t64_ids to authenticated;

-- Uyarı fikstürü (postgres rolü, RLS bypass — scan_attendance_alerts
-- ÇAĞRILMAZ, bu dosya yalnız RPC'leri test eder).
insert into attendance_alerts (id, organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum) values
  ('64701000-0000-0000-0000-000000000001','64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001',(select rule_ek_a from t64_ids),'2026-2027','2027-01-01',5,'sms','bekliyor'),      -- Bekliyor-Main
  ('64701000-0000-0000-0000-000000000002','64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001',(select rule_resmi_a from t64_ids),'2026-2027','2027-01-01',10,'resmi_yazi','bekliyor'), -- Bekliyor-Not500
  ('64701000-0000-0000-0000-000000000003','64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001',(select rule_ek_a from t64_ids),'2027-2028','2027-01-01',5,'sms','gonderildi'),       -- Gonderildi
  ('64701000-0000-0000-0000-000000000004','64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001',(select rule_resmi_a from t64_ids),'2027-2028','2027-01-01',10,'resmi_yazi','hata'),     -- Hata
  ('64701000-0000-0000-0000-000000000005','64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001',(select rule_ek_a from t64_ids),'2028-2029','2027-01-01',5,'sms','iptal'),             -- Iptal
  ('64701000-0000-0000-0000-000000000006','64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001',(select rule_ek_a from t64_ids),'2029-2030','2027-01-01',5,'sms','bekliyor'),          -- Bekliyor-AdminTest
  ('64701000-0000-0000-0000-000000000007','64101010-1010-1010-1010-101010101012','64401000-0000-0000-0000-000000000002',(select rule_resmi_b from t64_ids),'2026-2027','2027-01-01',5,'sms','bekliyor');          -- Bekliyor-B

update attendance_alerts set iptal_notu = 'onceden iptal edilmis test verisi'
 where id = '64701000-0000-0000-0000-000000000005';

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği). Pozitif çapa:
-- org_default_alert_config trigger'ı ÜÇ org için de tetiklendi (D7 kanıtı).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from attendance_alert_templates
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta#0: fikstur sonrasi attendance_alert_templates satir sayisi 4 (3 org x 1 sablon + 1 dogrudan fikstur)'); -- 1
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta#0: fikstur sonrasi attendance_alert_rules satir sayisi 4 (3 org x 1 kural + 1 dogrudan fikstur)'); -- 2
select results_eq(
  $$select count(*)::int from attendance
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[0], 'sigorta#0 (kapsam kilidi): attendance tablosu bu dosyada hic kullanilmadi (0)'); -- 3

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı — Ö-3 kanıtı.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','cancel_attendance_alert', array['jsonb'], 'cancel_attendance_alert(jsonb) fonksiyonu var'); -- 4
select has_function('public','save_alert_rules', array['jsonb'], 'save_alert_rules(jsonb) fonksiyonu var'); -- 5
select has_function('public','save_alert_template', array['jsonb'], 'save_alert_template(jsonb) fonksiyonu var'); -- 6

select ok(
  (select prosecdef from pg_proc where proname = 'cancel_attendance_alert' and pronamespace = 'public'::regnamespace),
  'cancel_attendance_alert: SECURITY DEFINER (prosecdef=true)'); -- 7
select ok(
  (select prosecdef from pg_proc where proname = 'save_alert_rules' and pronamespace = 'public'::regnamespace),
  'save_alert_rules: SECURITY DEFINER (prosecdef=true)'); -- 8
select ok(
  (select prosecdef from pg_proc where proname = 'save_alert_template' and pronamespace = 'public'::regnamespace),
  'save_alert_template: SECURITY DEFINER (prosecdef=true)'); -- 9

select ok(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname = 'cancel_attendance_alert' and pronamespace = 'public'::regnamespace),
  'cancel_attendance_alert: proconfig search_path=public iceriyor'); -- 10
select ok(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname = 'save_alert_rules' and pronamespace = 'public'::regnamespace),
  'save_alert_rules: proconfig search_path=public iceriyor'); -- 11
select ok(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname = 'save_alert_template' and pronamespace = 'public'::regnamespace),
  'save_alert_template: proconfig search_path=public iceriyor'); -- 12

select has_column('public','attendance_alert_rules','sablon_tip','attendance_alert_rules.sablon_tip kolonu var'); -- 13
select ok(
  exists(
    select 1 from pg_attribute
    where attrelid = 'public.attendance_alert_rules'::regclass
      and attname = 'sablon_tip' and attgenerated = 's'
  ),
  'Yapi (O-3): sablon_tip URETILMIS (generated stored, attgenerated=s)'); -- 14

select ok(
  exists(select 1 from pg_constraint where conname = 'attendance_alert_templates_org_id_tip_unique' and contype = 'u'),
  'Yapi (O-3): attendance_alert_templates_org_id_tip_unique UNIQUE kisiti var'); -- 15
select ok(
  exists(select 1 from pg_constraint where conname = 'attendance_alert_rules_org_id_sablon_id_sablon_tip_fkey' and contype = 'f'),
  'Yapi (O-3): rules->templates UCLU bilesik FK (organization_id, sablon_id, sablon_tip) var'); -- 16
select ok(
  exists(
    select 1 from pg_constraint
    where conname = 'attendance_alert_rules_org_id_sablon_id_sablon_tip_fkey'
      and pg_get_constraintdef(oid) not ilike '%on delete%'
  ),
  'Yapi (O-3): uclu bilesik FK ON DELETE icermiyor (NO ACTION kaniti)'); -- 17
select ok(
  exists(select 1 from pg_constraint where conname = 'attendance_alert_rules_org_id_sablon_id_sablon_tip_fkey' and confdeltype = 'a'),
  'Yapi (O-3): uclu bilesik FK confdeltype=a (NO ACTION dogrudan pg_constraint kaniti)'); -- 18

-- Davranışsal Ö-3 negatifi/pozitifleri (org A64 üzerinde — postgres rolü, RLS bypass).
select throws_ok(
  format($$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    values ('64101010-1010-1010-1010-101010101011', null, 33, 'toplam', 'sms', %L)$$, (select tmpl_resmi_a from t64_ids)),
  '23503', null, 'O-3 (negatif): sms kurali + resmi_yazi sablonu -> 23503 (uclu FK reddeder)'); -- 19
select lives_ok(
  format($$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    values ('64101010-1010-1010-1010-101010101011', null, 34, 'toplam', 'sms', %L)$$, (select tmpl_sms_a from t64_ids)),
  'O-3 (eslesen pozitif): sms kurali + sms sablonu -> lives_ok'); -- 20
select lives_ok(
  format($$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    values ('64101010-1010-1010-1010-101010101011', null, 35, 'toplam', 'eposta', %L)$$, (select tmpl_resmi_a from t64_ids)),
  'O-3 (ikinci pozitif): eposta kurali + resmi_yazi sablonu -> lives_ok (MATCH SIMPLE ile FK atlanir, sablon_tip NULL)'); -- 21
select results_eq(
  $$select sablon_tip from attendance_alert_rules where organization_id='64101010-1010-1010-1010-101010101011' and esik_gun_sayisi=34$$,
  array['sms'::text], 'sablon_tip deger kaniti: sms kuralinda sablon_tip=sms'); -- 22
select results_eq(
  $$select sablon_tip is null from attendance_alert_rules where organization_id='64101010-1010-1010-1010-101010101011' and esik_gun_sayisi=35$$,
  array[true], 'sablon_tip deger kaniti: eposta kuralinda sablon_tip=null'); -- 23

-- Bu üç yapı-doğrulama kuralı (33 reddedildi/34/35) test verisidir — sonraki
-- bölümlerin org-scoped sayımlarını bozmasın diye HEMEN silinir.
delete from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101011' and esik_gun_sayisi in (34, 35);

select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta (Bolum A sonrasi): attendance_alert_rules 4 - yapi test verisi temizlendi'); -- 24

-- ════════════════════════════════════════════════════════════════════
-- B. ACL.
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('anon','public.cancel_attendance_alert(jsonb)','execute'), false, 'ACL: anon cancel_attendance_alert i cagiramaz'); -- 25
select is(has_function_privilege('anon','public.save_alert_rules(jsonb)','execute'), false, 'ACL: anon save_alert_rules i cagiramaz'); -- 26
select is(has_function_privilege('anon','public.save_alert_template(jsonb)','execute'), false, 'ACL: anon save_alert_template i cagiramaz'); -- 27

select is(has_function_privilege('service_role','public.cancel_attendance_alert(jsonb)','execute'), false, 'ACL (dar durus): service_role cancel_attendance_alert i cagiramaz'); -- 28
select is(has_function_privilege('service_role','public.save_alert_rules(jsonb)','execute'), false, 'ACL (dar durus): service_role save_alert_rules i cagiramaz'); -- 29
select is(has_function_privilege('service_role','public.save_alert_template(jsonb)','execute'), false, 'ACL (dar durus): service_role save_alert_template i cagiramaz'); -- 30

select is(has_function_privilege('authenticated','public.cancel_attendance_alert(jsonb)','execute'), true, 'ACL (eslesen pozitif): authenticated cancel_attendance_alert i cagirabilir'); -- 31
select is(has_function_privilege('authenticated','public.save_alert_rules(jsonb)','execute'), true, 'ACL (eslesen pozitif): authenticated save_alert_rules i cagirabilir'); -- 32
select is(has_function_privilege('authenticated','public.save_alert_template(jsonb)','execute'), true, 'ACL (eslesen pozitif): authenticated save_alert_template i cagirabilir'); -- 33

-- ════════════════════════════════════════════════════════════════════
-- C. cancel_attendance_alert — ÜÇ KAPI negatifleri + durum makinesi.
-- ════════════════════════════════════════════════════════════════════

-- KAPI 1: rol. Y5-4b: öğretmen / veli / muhasebe rol kapısı iddiaları (34)–(36) silindi.

-- KAPI 2: abonelik. Y2-2: "cancel_attendance_alert: aktif abonelik yoksa abonelik_yok" (37) iddiası kalktı — abonelik kapısı söküldü.

-- KAPI biçim negatifleri.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','bozuk-id','alertId','64701000-0000-0000-0000-000000000001','iptalNotu','Test notu'))$$,
  'P0001','gecersiz_girdi','cancel_attendance_alert: bozuk organizationId gecersiz_girdi'); -- 38
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','bozuk-id','iptalNotu','Test notu'))$$,
  'P0001','gecersiz_girdi','cancel_attendance_alert: bozuk alertId gecersiz_girdi'); -- 39
reset role;

-- Çapraz-kiracı negatif + eşleşen pozitif (org B kendi uyarısını iptal edebiliyor).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101012','alertId','64701000-0000-0000-0000-000000000001','iptalNotu','Test notu'))$$,
  'P0001','gecersiz_girdi','cancel_attendance_alert: capraz-kiraci (org B + org A nin alertId si) gecersiz_girdi'); -- 40
select lives_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101012','alertId','64701000-0000-0000-0000-000000000007','iptalNotu','Org B kendi iptali'))$$,
  'cancel_attendance_alert: org B kendi uyarisini basariyla iptal edebiliyor (eslesen pozitif)'); -- 41
reset role;
select results_eq(
  $$select durum from attendance_alerts where id = '64701000-0000-0000-0000-000000000007'$$,
  array['iptal'::text], 'org B iptali: durum gercekten iptal oldu'); -- 42

-- iptalNotu negatifleri + eşleşen pozitif (500 karakter).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000002','iptalNotu',''))$$,
  'P0001','gecersiz_girdi','cancel_attendance_alert: bos iptalNotu gecersiz_girdi'); -- 43
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000002','iptalNotu','   '))$$,
  'P0001','gecersiz_girdi','cancel_attendance_alert: whitespace-only iptalNotu gecersiz_girdi (trim sonrasi bos)'); -- 44
select throws_ok(
  format($$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000002','iptalNotu',%L))$$, repeat('a', 501)),
  'P0001','gecersiz_girdi','cancel_attendance_alert: 501 karakter iptalNotu gecersiz_girdi'); -- 45
select lives_ok(
  format($$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000002','iptalNotu',%L))$$, repeat('a', 500)),
  'cancel_attendance_alert: 500 karakter iptalNotu basarili (eslesen pozitif)'); -- 46
reset role;

-- Durum makinesi negatifleri.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000003','iptalNotu','Test notu'))$$,
  'P0001','gecersiz_durum','cancel_attendance_alert: durum=gonderildi olan uyari gecersiz_durum'); -- 47
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000004','iptalNotu','Test notu'))$$,
  'P0001','gecersiz_durum','cancel_attendance_alert: durum=hata olan uyari gecersiz_durum'); -- 48
select throws_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000005','iptalNotu','Test notu'))$$,
  'P0001','gecersiz_durum','cancel_attendance_alert: durum=iptal olan uyari gecersiz_durum (zaten iptal)'); -- 49

-- Durum makinesi pozitifi (owner, ana çağrı — Bekliyor-Main) + role-pozitif kanıtı.
select lives_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000001','iptalNotu','Owner iptal notu'))$$,
  'cancel_attendance_alert: owner basariyla bekliyor->iptal geciriyor (eslesen pozitif, ana cagri)'); -- 50
reset role;
select results_eq(
  $$select durum, iptal_notu from attendance_alerts where id = '64701000-0000-0000-0000-000000000001'$$,
  $$values ('iptal'::text, 'Owner iptal notu'::text)$$,
  'pozitif sonrasi satir: durum=iptal ve iptal_notu yazilmis'); -- 51

-- admin rol-pozitif kanıtı (ayrı satır — Bekliyor-AdminTest).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.cancel_attendance_alert(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','alertId','64701000-0000-0000-0000-000000000006','iptalNotu','Admin iptal notu'))$$,
  'cancel_attendance_alert: admin basariyla iptal edebiliyor (eslesen pozitif)'); -- 52
reset role;

-- Audit assert'i.
select ok(
  exists(
    select 1 from audit_log
    where organization_id = '64101010-1010-1010-1010-101010101011'
      and action = 'attendance_alert.cancelled'
      and entity_id = '64701000-0000-0000-0000-000000000001'
      and diff->>'iptal_notu' = 'Owner iptal notu'
      and diff ? 'child_id'
  ),
  'audit: attendance_alert.cancelled satiri VAR, iptal_notu+child_id dogru'); -- 53
select is_empty(
  $$select 1 from audit_log
     where organization_id = '64101010-1010-1010-1010-101010101011'
       and action = 'attendance_alert.cancelled'
       and entity_id = '64701000-0000-0000-0000-000000000001'
       and diff::text like '%CanceltestA%'$$,
  'audit (negatif): diff cocugun SOYADINI (CanceltestA) tasimiyor - veri minimizasyonu'); -- 54

-- D9 kilidiyle etkileşim: iptal edilmiş uyarı için aynı dörtlüyle ikinci INSERT reddedilir.
select throws_ok(
  format($$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '64101010-1010-1010-1010-101010101011','64401000-0000-0000-0000-000000000001', rule_ek_a, '2026-2027','2027-02-01',9,'sms'
    from t64_ids$$),
  '23505', null, 'D9 kilidiyle etkilesim: RPC ile iptal edilmis (org,child,rule,donem) dortlusu YENIDEN ACILAMAZ'); -- 55

-- Kapsam kilidi sigortası (Bölüm C sonrası — templates/rules org-scoped değişmedi).
select results_eq(
  $$select count(*)::int from attendance_alert_templates
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta (Bolum C sonrasi): attendance_alert_templates hala 4 (cancel rules/templates a dokunmadi)'); -- 56
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta (Bolum C sonrasi): attendance_alert_rules hala 4'); -- 57

-- ════════════════════════════════════════════════════════════════════
-- D. save_alert_rules.
-- ════════════════════════════════════════════════════════════════════

-- ÜÇ KAPI negatifleri (rol). Y5-4b: öğretmen / veli / muhasebe iddiaları (58)–(60) silindi.

-- abonelik_yok. Y2-2: "save_alert_rules: aktif abonelik yoksa abonelik_yok" (61) iddiası kalktı — abonelik kapısı söküldü.

-- rules dizi/uzunluk kapısı.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules','not-an-array'))$$,
  'P0001','gecersiz_girdi','save_alert_rules: rules dizi degil gecersiz_girdi'); -- 62
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',
    (select jsonb_agg(jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)) from generate_series(1,51))))$$,
    (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: 51 ogeli dizi gecersiz_girdi (ust sinir 50)'); -- 63

-- Alan negatifleri (her biri tek-ögeli dizi, org A64).
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi','5','sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true))))$$, (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: esikGunSayisi metin (string) gecersiz_girdi'); -- 64
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',0,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true))))$$, (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: esikGunSayisi=0 gecersiz_girdi'); -- 65
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','sacma','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true))))$$, (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: sayimTipi=sacma gecersiz_girdi'); -- 66
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','sms_','locationId',null,'sablonId',%L,'aktif',true))))$$, (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: bildirimTipi=sms_ gecersiz_girdi'); -- 67
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif','evet'))))$$, (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: aktif metin (string) gecersiz_girdi'); -- 68
select throws_ok(
  $$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','sablonId',(select tmpl_resmi_a::text from t64_ids),'aktif',true))))$$,
  'P0001','gecersiz_girdi','save_alert_rules: locationId anahtari EKSIK gecersiz_girdi (anahtar-yok != null)'); -- 69
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',%L,'sablonId',%L,'aktif',true))))$$,
    '64201010-0000-0000-0000-000000000002', (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: locationId baska org (B64) un lokasyonu gecersiz_girdi'); -- 70
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true))))$$,
    (select tmpl_resmi_b::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: sablonId baska org (B64) un sablonu gecersiz_girdi'); -- 71
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true))))$$,
    (select rule_resmi_b::text from t64_ids), (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: id baska org (B64) un kurali gecersiz_girdi (capraz-kiraci sizdirma yok)'); -- 72
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true))))$$,
    (select tmpl_sms_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: bildirimTipi=resmi_yazi + baska tip sablon gecersiz_girdi'); -- 73
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','sms','locationId',null,'sablonId',%L,'aktif',true))))$$,
    (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: bildirimTipi=sms gecersiz_girdi'); -- 73b
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',9,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('esikGunSayisi',9,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',false)
  )))$$, (select tmpl_resmi_a::text from t64_ids), (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules: payload ici mukerrer dortlu (ayni location+bildirim+esik+sayim) gecersiz_girdi'); -- 74
-- K-3 (Oturum 2 Opus): payload icinde AYNI id iki kez -> 1. TUR'da reddedilir
-- (son yazan kazanmaz). Farkli esikGunSayisi/bildirimTipi degerleriyle -- bu
-- dortlu-anahtar cakismasindan BAGIMSIZ, saf id-mukerrerligini test eder.
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',11,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('id',%L,'esikGunSayisi',12,'sayimTipi','toplam','bildirimTipi','eposta','locationId',null,'sablonId',%L,'aktif',false)
  )))$$,
    (select rule_ek_a::text from t64_ids), (select tmpl_resmi_a::text from t64_ids),
    (select rule_ek_a::text from t64_ids), (select tmpl_resmi_a::text from t64_ids)),
  'P0001','gecersiz_girdi','save_alert_rules (K-3): payload icinde MUKERRER id gecersiz_girdi (son yazan kazanmaz)'); -- 75
reset role;

-- Bu noktaya kadar HİÇBİR yazma olmadı (hepsi validasyon aşamasında reddedildi) — sigorta.
-- ⚠ role reset EDİLDİ (postgres/RLS-bypass) — aksi halde bu sorgu aaaaaa64'ün
-- yalnız org A64'ü GÖREBİLEN RLS bağlamında koşar ve org B64/C64 satırlarını
-- SAYAMAZDI (yanlış-negatif sahte kırmızı).
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta (D negatifleri sonrasi): attendance_alert_rules hala 4 - hicbir negatif yazma birakmadi'); -- 76

-- Eşleşen pozitif (büyük çağrı): eklenen + güncellenen + pasiflesen aynı anda.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',6,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)
  )))$$, (select rule_ek_a::text from t64_ids), (select tmpl_resmi_a::text from t64_ids), (select tmpl_resmi_a::text from t64_ids)),
  'save_alert_rules: gecerli tam liste basariyla kaydedilir (owner, eslesen pozitif)'); -- 77
reset role;

-- Yeni kuralın id'sini yakala (sonraki no-op çağrısında kullanılacak).
do $$
declare v_id uuid;
begin
  select id into v_id from attendance_alert_rules
   where organization_id = '64101010-1010-1010-1010-101010101011'
     and esik_gun_sayisi = 8 and bildirim_tipi = 'resmi_yazi' and sayim_tipi = 'toplam' and location_id is null;
  perform set_config('pgtap.a64_new_rule_id', v_id::text, false);
end;
$$;

select ok(current_setting('pgtap.a64_new_rule_id', true) is not null,
  'buyuk cagri: eklenen kural GERCEKTEN olustu (id yakalandi)'); -- 78
select results_eq(
  $$select esik_gun_sayisi from attendance_alert_rules where id = (select rule_ek_a from t64_ids)$$,
  array[6], 'buyuk cagri: guncellenen kuralin esik_gun_sayisi 5 -> 6 degisti'); -- 79
select results_eq(
  $$select aktif from attendance_alert_rules where id = (select rule_resmi_a from t64_ids)$$,
  array[false], 'buyuk cagri: listede olmayan varsayilan (resmi_yazi) kural aktif=false a cekildi'); -- 80
select ok(
  exists(select 1 from attendance_alert_rules where id = (select rule_resmi_a from t64_ids)),
  'buyuk cagri: pasiflesen kural SATIRI hala MEVCUT (silinmedi)'); -- 81

-- Audit assert'i.
select ok(
  exists(
    select 1 from audit_log
    where organization_id = '64101010-1010-1010-1010-101010101011'
      and action = 'attendance_alert_rules.updated'
      and (diff->>'eklenen')::int = 1
      and (diff->>'guncellenen')::int = 1
      and (diff->>'pasiflesen')::int = 1
  ),
  'audit: attendance_alert_rules.updated satiri VAR, uc sayac da 1'); -- 82

-- No-op ikinci çağrı (admin rolüyle — AYNI ZAMANDA "admin başarılı" role-pozitif kanıtı).
select count(*) into temporary noop_audit_before from audit_log
 where organization_id = '64101010-1010-1010-1010-101010101011' and action = 'attendance_alert_rules.updated';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',6,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('id',%L,'esikGunSayisi',8,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)
  )))$$,
    (select rule_ek_a::text from t64_ids), (select tmpl_resmi_a::text from t64_ids),
    current_setting('pgtap.a64_new_rule_id'), (select tmpl_resmi_a::text from t64_ids)),
  'save_alert_rules: admin AYNI icerikle ikinci (no-op) cagriyi basariyla yapar (eslesen pozitif, admin rol kaniti)'); -- 83
reset role;

select ok(
  (select count(*) from audit_log
    where organization_id = '64101010-1010-1010-1010-101010101011' and action = 'attendance_alert_rules.updated')
    = (select count from noop_audit_before),
  'no-op negatifi: ikinci (degersiz) cagri sonrasi YENI audit satiri YOK (sayi degismedi)'); -- 84
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[5], 'sigorta (Bolum D sonrasi): attendance_alert_rules 5 (4 + 1 gercek ekleme, no-op ikinci silmedi/eklemedi)'); -- 85
select results_eq(
  $$select count(*)::int from attendance_alert_templates
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta (Bolum D sonrasi): attendance_alert_templates hala 4 (save_alert_rules sablona dokunmaz)'); -- 86

-- ════════════════════════════════════════════════════════════════════
-- E. save_alert_template.
-- ════════════════════════════════════════════════════════════════════

-- ÜÇ KAPI negatifleri (rol). Y5-4b: öğretmen / veli / muhasebe iddiaları (87)–(89) silindi.

-- abonelik_yok. Y2-2: "save_alert_template: aktif abonelik yoksa abonelik_yok" (90) iddiası kalktı — abonelik kapısı söküldü.

-- biçim negatifi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','bozuk-id','tip','resmi_yazi','icerik','Test'))$$,
  'P0001','gecersiz_girdi','save_alert_template: bozuk organizationId gecersiz_girdi'); -- 91

-- tip negatifi.
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','eposta','icerik','Test'))$$,
  'P0001','gecersiz_girdi','save_alert_template: tip=eposta gecersiz_girdi (yalniz resmi_yazi)'); -- 92

-- icerik negatifleri.
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik',''))$$,
  'P0001','gecersiz_girdi','save_alert_template: bos icerik gecersiz_girdi'); -- 93
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','   '))$$,
  'P0001','gecersiz_girdi','save_alert_template: whitespace-only icerik gecersiz_girdi'); -- 94

-- sms tipi artik reddedilir (95; eski 500 karakter siniri ve pozitifi 96 dustu).
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','sms','icerik','Test'))$$,
  'P0001','gecersiz_girdi','save_alert_template: tip=sms gecersiz_girdi'); -- 95

-- resmi_yazi uzunluk sınırı (5000).
select lives_ok(
  format($$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik',%L))$$, repeat('a', 5000)),
  'save_alert_template: resmi_yazi icerik 5000 karakter basarili (eslesen pozitif)'); -- 97
select throws_ok(
  format($$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik',%L))$$, repeat('a', 5001)),
  'P0001','gecersiz_girdi','save_alert_template: resmi_yazi icerik 5001 karakter gecersiz_girdi'); -- 98

-- [D6] Bilinmeyen belirteç negatifleri.
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','Merhaba [Kan Grubu] mesaji'))$$,
  'P0001','gecersiz_girdi','save_alert_template (D6): bilinmeyen belirtec [Kan Grubu] gecersiz_girdi'); -- 99
-- 100 düştü (Y3-5b): sms sablonuna ozgu belirtec reddi; sms tipi artik tipten reddedilir (95).
select throws_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','Bos belirtec [] burada'))$$,
  'P0001','gecersiz_girdi','save_alert_template (D6): bos belirtec [] gecersiz_girdi'); -- 101

-- [D6] Eşleşen pozitifler.
select lives_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','[Öğrenci Adı] [Gün Sayısı] [Okul Adı] [Sınıf] [Veli Adı] [Devamsızlık Tarihleri] [Tarih] [Kampüs Adı] [Müdür Adı] devamsizlik.'))$$,
  'save_alert_template (D6): izinli 9 belirtecin hepsini iceren resmi yazi metni basarili'); -- 102
select lives_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','Hic belirtec icermeyen duz metin, tamamen serbest.'))$$,
  'save_alert_template (D6): hic belirtec icermeyen duz metin basarili'); -- 103

-- Upsert kanıtı (aynı org+tip ikinci çağrı satır sayısını artırmaz, içerik güncellenir).
select results_eq(
  $$select count(*)::int from attendance_alert_templates where organization_id='64101010-1010-1010-1010-101010101011' and tip='resmi_yazi'$$,
  array[1], 'upsert kaniti: resmi yazi sablonu ikinci/ucuncu cagrilardan sonra HALA tek satir'); -- 104
select results_eq(
  $$select icerik from attendance_alert_templates where organization_id='64101010-1010-1010-1010-101010101011' and tip='resmi_yazi'$$,
  array['Hic belirtec icermeyen duz metin, tamamen serbest.'::text],
  'upsert kaniti: icerik EN SON cagriyla guncellendi'); -- 105
reset role;

-- Admin role-pozitif kanıtı (org A64, resmi_yazi — doğrudan eklenen sms fikstürü şablonundan bağımsız).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','Admin tarafindan guncellenen resmi yazi metni.'))$$,
  'save_alert_template: admin basariyla kaydeder (eslesen pozitif, admin rol kaniti)'); -- 106
reset role;

-- Audit assert'i (son değişiklik — resmi_yazi, admin çağrısı).
select ok(
  exists(
    select 1 from audit_log
    where organization_id = '64101010-1010-1010-1010-101010101011'
      and action = 'attendance_alert_template.updated'
      and diff->>'tip' = 'resmi_yazi'
      and (diff->>'icerik_uzunluk')::int = length('Admin tarafindan guncellenen resmi yazi metni.')
  ),
  'audit: attendance_alert_template.updated satiri VAR, tip+icerik_uzunluk dogru'); -- 107
select is_empty(
  $$select 1 from audit_log
     where organization_id = '64101010-1010-1010-1010-101010101011'
       and action = 'attendance_alert_template.updated'
       and diff::text like '%Admin tarafindan guncellenen%'$$,
  'audit (negatif): diff sablon METNINI tasimiyor - veri minimizasyonu'); -- 108

-- no-op audit negatifi: AYNI içerikle tekrar çağrı → yeni audit YOK.
select count(*) into temporary tpl_audit_before from audit_log
 where organization_id = '64101010-1010-1010-1010-101010101011' and action = 'attendance_alert_template.updated';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_alert_template(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101011','tip','resmi_yazi','icerik','Admin tarafindan guncellenen resmi yazi metni.'))$$,
  'save_alert_template: icerik DEGISMEYEN ikinci cagri basarili (no-op, lives_ok)'); -- 109
reset role;
select ok(
  (select count(*) from audit_log
    where organization_id = '64101010-1010-1010-1010-101010101011' and action = 'attendance_alert_template.updated')
    = (select count from tpl_audit_before),
  'no-op negatifi: icerik degismeyen cagri sonrasi YENI audit satiri YOK'); -- 110

select results_eq(
  $$select count(*)::int from attendance_alert_templates
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[4], 'sigorta (Bolum E sonrasi): attendance_alert_templates hala 4 (yalniz upsert, hic insert yok)'); -- 111
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[5], 'sigorta (Bolum E sonrasi): attendance_alert_rules hala 5 (save_alert_template kurala dokunmaz)'); -- 112

-- ════════════════════════════════════════════════════════════════════
-- F. Kapsam kilidi (regresyon bekçisi).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from attendance
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[0], 'kapsam kilidi: tum RPC cagrilari SONRASI attendance tablosu HALA 0 (bu dosya hic dokunmadi)'); -- 113
select results_eq(
  $$select count(*)::int from attendance_alerts
     where organization_id in ('64101010-1010-1010-1010-101010101011','64101010-1010-1010-1010-101010101012','64101010-1010-1010-1010-101010101013')$$,
  array[7], 'kapsam kilidi: attendance_alerts satir sayisi 7 (fikstur tabani, cancel INSERT etmedi/silmedi)'); -- 114

-- ════════════════════════════════════════════════════════════════════
-- D2. G24 Görev 4 (Ö-2) — eşik-takası (threshold swap) senaryosu. Section
--    D'nin (save_alert_rules) devamıdır, dosya sonuna eklendi (mevcut
--    Bölüm E/F numaraları BOZULMASIN — renumerasyon YOK). DEDİKE dördüncü
--    bir org (D64) kullanılır: yukarıdaki TÜM "sigorta"/"kapsam kilidi"
--    sorguları org id listesiyle (in ('...11','...12','...13')) SINIRLI
--    olduğundan D64'teki hiçbir satır o sayaçları ETKİLEMEZ.
-- ════════════════════════════════════════════════════════════════════

insert into organizations (id, name, slug) values
  ('64101010-1010-1010-1010-101010101014','Okul D64','okul-d64-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('64101010-1010-1010-1010-101010101014','aaaaaa64-0000-0000-0000-000000000001','owner','active');

-- org_default_alert_config trigger'ı D64 için de tetiklendi (D7): 1 şablon
-- (resmi_yazi) + resmi_yazi/10/toplam kuralı otomatik doğdu.
create temporary table t64_d2_ids as
select
  (select id from attendance_alert_templates where organization_id = '64101010-1010-1010-1010-101010101014' and tip = 'resmi_yazi') as tmpl_resmi_d,
  (select id from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101014' and bildirim_tipi = 'resmi_yazi') as rule_esik5_d;
grant select on t64_d2_ids to authenticated;

-- Kurulum: varsayılan resmi_yazi/10 kuralı (rule_esik5_d) eşik=5'e çekilir ve
-- ikinci bir resmi_yazi kuralı (esik=10) eklenir — payload her ikisini de
-- taşır (bu D64'e özel bir sonuçtur, A64/B64/C64 sayaçlarını etkilemez).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101014','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',5,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('esikGunSayisi',10,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)
  )))$$,
    (select rule_esik5_d::text from t64_d2_ids), (select tmpl_resmi_d::text from t64_d2_ids), (select tmpl_resmi_d::text from t64_d2_ids)),
  'O-2 (kurulum): D64 icin ikinci resmi_yazi kurali (esik=10) basariyla eklendi'); -- 115
reset role;

do $$
declare v_id uuid;
begin
  select id into v_id from attendance_alert_rules
   where organization_id = '64101010-1010-1010-1010-101010101014'
     and bildirim_tipi = 'resmi_yazi' and esik_gun_sayisi = 10;
  perform set_config('pgtap.d64_rule10_id', v_id::text, false);
end;
$$;

-- Ana kanıt: iki resmi_yazi kuralının eşikleri TAKAS edilir (5<->10). Deferrable
-- kısıt OLMASAYDI ilk update (esik5_d: 5->10) ANLIK olarak rule10'un (henüz
-- 10 olan) kaydıyla ÇAKIŞIRDI; ham 23505 verirdi. lives_ok bunun ARTIK
-- olmadığını kanıtlar.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101014','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',10,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('id',%L,'esikGunSayisi',5,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)
  )))$$,
    (select rule_esik5_d::text from t64_d2_ids), (select tmpl_resmi_d::text from t64_d2_ids),
    current_setting('pgtap.d64_rule10_id'), (select tmpl_resmi_d::text from t64_d2_ids)),
  'O-2 (ana kanit): esik takasi ham 23505 vermeden basariyla tamamlanir (deferred kisit)'); -- 116
reset role;

select results_eq(
  $$select esik_gun_sayisi from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101014' and id = (select rule_esik5_d from t64_d2_ids)$$,
  array[10], 'O-2: takas sonrasi eski esik=5 kurali simdi esik=10'); -- 117
select results_eq(
  format($$select esik_gun_sayisi from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101014' and id = %L$$, current_setting('pgtap.d64_rule10_id')),
  array[5], 'O-2: takas sonrasi eski esik=10 kurali simdi esik=5'); -- 118
select results_eq(
  $$select count(*)::int from attendance_alert_rules where organization_id = '64101010-1010-1010-1010-101010101014' and bildirim_tipi = 'resmi_yazi'$$,
  array[2], 'O-2: takas sonrasi D64 icin resmi_yazi kural SAYISI degismedi (2)'); -- 119

-- Eşleşen negatif: payload İÇİNDE GERÇEKTEN mükerrer iki kural -> RPC'nin
-- KENDİ 1. TUR kapısı ham 23505 DEĞİL, kapalı sözlük 'gecersiz_girdi' verir
-- (DB kısıtına hiç ulaşmadan reddedilir).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101014','rules',jsonb_build_array(
    jsonb_build_object('esikGunSayisi',20,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('esikGunSayisi',20,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)
  )))$$, (select tmpl_resmi_d::text from t64_d2_ids), (select tmpl_resmi_d::text from t64_d2_ids)),
  'P0001','gecersiz_girdi','O-2 (eslesen negatif): payload icinde GERCEK mukerrer esik -> RPC kapisi gecersiz_girdi verir (ham 23505 DEGIL)'); -- 120
reset role;

-- İkinci negatif: RPC DIŞINDA, doğrudan iki insert ile mükerrer kural ->
-- genel duruş HÂLÂ immediate. ⚠ Yukarıdaki save_alert_rules çağrıları bu
-- kısıtı BU pgTAP dosyasının transaction'ı SÜRESİNCE (set constraints
-- transaction-kapsamlıdır, fonksiyon dönüşünde OTOMATİK sıfırlanmaz)
-- deferred moda ALDI — bu negatifin GERÇEKTEN immediate modda çalıştığını
-- garanti etmek için mod önce elle IMMEDIATE'e geri alınır (bu noktada
-- geçerli veri UYUMLU olduğundan hiçbir ihlal tetiklenmez).
set constraints public.attendance_alert_rules_tekil_key immediate;
select throws_ok(
  $$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    select '64101010-1010-1010-1010-101010101014', null, 10, 'toplam', 'resmi_yazi', tmpl_resmi_d
    from t64_d2_ids$$,
  '23505', null, 'O-2 (ikinci negatif): RPC DISINDA dogrudan INSERT ile mukerrer kural yine 23505 ile reddedilir (genel durus immediate)'); -- 121

-- ════════════════════════════════════════════════════════════════════
-- D3. G24 Oturum 3 Opus Ö3-1 — "Kaldır" (payload'dan çıkarılan bir kural
--    SİLİNMEZ, SİLME YOK adımıyla aktif=false'a çekilir) + AYNI ÇAĞRIDA aynı
--    dörtlüyle YENİ bir kural eklenmesi senaryosu. D2'nin (org D64) devamı —
--    yukarıdaki sigorta/kapsam-kilidi sorguları D64'ü SAYMAZ (D2 başlığındaki
--    AYNI gerekçe). Bu bölüm başlarken D64 durumu (D2'nin son iki negatifi
--    hiçbir yazma BIRAKMADI — throws_ok'un savepoint'i tüm yazmaları geri
--    aldı): rule_esik5_d = resmi_yazi/esik=10/aktif=true, d64_rule10_id =
--    resmi_yazi/esik=5/aktif=true (ana kanıt swap sonrası hâli).
--
--    Ö3-1'İN ÇÖZDÜĞÜ BOŞLUK: bu çağrının payload'ı rule_esik5_d'nin id'sini
--    İÇERMEZ ("Kaldır") -> SİLME YOK adımı onu aktif=false'a çeker AMA
--    tekil anahtarını (organization_id, location_key, resmi_yazi, 10, toplam)
--    DEĞİŞTİRMEZ (`aktif` kısıtın parçası DEĞİL). AYNI çağrıda id'siz yeni
--    bir satır AYNI dörtlüyle (resmi_yazi/esik=10/toplam/location=null) eklenir.
--    1. TUR'un v_seen_keys kontrolü bunu YAKALAYAMAZ (payload'da bu anahtar
--    yalnız BİR kez geçer — payload-İÇİ çakışma yok). Düzeltmeden ÖNCE bu
--    senaryo, deferred kısıt yüzünden COMMIT'e kadar sessiz kalıp ham 23505'i
--    doğrudan istemciye sızdırıyordu; migration'ın eklediği erken-immediate +
--    yakala bloğu artık bunu fonksiyon İÇİNDE `gecersiz_girdi`ye çevirir.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa64-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.save_alert_rules(jsonb_build_object('organizationId','64101010-1010-1010-1010-101010101014','rules',jsonb_build_array(
    jsonb_build_object('id',%L,'esikGunSayisi',5,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true),
    jsonb_build_object('esikGunSayisi',10,'sayimTipi','toplam','bildirimTipi','resmi_yazi','locationId',null,'sablonId',%L,'aktif',true)
  )))$$,
    current_setting('pgtap.d64_rule10_id'), (select tmpl_resmi_d::text from t64_d2_ids),
    (select tmpl_resmi_d::text from t64_d2_ids)),
  'P0001','gecersiz_girdi','O-3.1 (Oturum 3 Opus negatifi): "Kaldir" (payload disi birakilan rule_esik5_d aktif=false a cekilir) + AYNI cagrida ayni dortluyle YENI kural eklenmesi -> gecersiz_girdi (ham 23505 DEGIL, deferred kisit fonksiyon icinde erken yakalanir)'); -- 122
reset role;

-- Rollback kaniti: basarisiz cagri D64 satirlarini DEGISTIRMEDI (pgTAP
-- throws_ok'un ic exception yakalamasinin implicit savepoint'i fonksiyonun
-- TUM yazmalarini -- yeni insert + SILME YOK pasiflestirmesi DAHIL -- geri
-- aldi). rule_esik5_d HALA aktif=true VE esik=10 (swap sonrasi durumundan farksiz).
select results_eq(
  format($$select aktif from attendance_alert_rules where id = %L$$, (select rule_esik5_d::text from t64_d2_ids)),
  array[true],
  'O-3.1: basarisiz cagri SONRASI rule_esik5_d HALA aktif=true (rollback kaniti - kismi yazma kalmadi)'); -- 123
select results_eq(
  format($$select esik_gun_sayisi from attendance_alert_rules where id = %L$$, (select rule_esik5_d::text from t64_d2_ids)),
  array[10],
  'O-3.1: basarisiz cagri SONRASI rule_esik5_d esik_gun_sayisi HALA 10 (kismi yazma kalmadi)'); -- 124

select * from finish();
rollback;
