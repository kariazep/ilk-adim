begin;
create extension if not exists pgtap with schema extensions;
select plan(121); -- Y3-5b: 131→130 — varsayılan SMS şablonunun belirteç iddiası (#69) düştü; öteki her iddia aynen ya da eşdeğeriyle · Y5-4b: 130→121 — rol dışı üyelik süpürmesi: öğretmen / veli / muhasebe üyelikleri ve (97)–(105) silindi

-- G24 Faz 1 — devamsızlık uyarı şeması: attendance_alert_templates/
-- attendance_alert_rules/attendance_alerts + egitim_yili(date) + D7
-- tohumlama (varsayılan şablon/kural + organizations trigger'ı) +
-- role_can('attendance.alerts'). Kaynak: G24 Görev 1 görev kartı (Opus)
-- §3.5. İskelet: 59_class_memberships.sql:1-30 (başlık + begin;…rollback;
-- + plan(N) + K4 sigorta sayımı), 61_bulletins_rpc.sql:22-70 (lokasyonlu
-- iki-org fikstürü) + 46_lokasyon_izolasyon.sql:1-30 (izolasyon fikstürü).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI
-- dosyada eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA ve her
-- senaryo grubundan sonra org-scoped satır-sayısı sigorta assert'i VAR.
--
-- Fikstür: org A62 (owner + admin[yalnız L1]; Y5-4b: teacher / accounting /
-- parent üyelikleri kalktı) + org B62 (owner, çapraz-kiracı hedefi) + org C62 (Bölüm C'de
-- test-içinde açılır — trigger pozitif kanıtı). `insert into organizations`
-- her iki ilk org için `org_default_alert_config` trigger'ını TETİKLER —
-- 1 şablon (resmi_yazi) + 1 kural (10 gün / toplam / resmi_yazi) OTOMATİK
-- doğar (sigorta #0 tam olarak bunu ölçer).
--
-- UUID öneki (dosya no 62): kullanıcılar aaaaaa62…/bbbbbb62…/cccccc62…/
-- dddddd62…/eeeeee62…/ffffff62…; org A 62101010-…-101011, org B …101012,
-- org C (test-içi) …101013; lokasyonlar 62201010-…-0001/0002; çocuklar
-- 62401000-…; veliler 62501000-…; şablon/kural/uyarı id'leri ELLE VERİLMEZ
-- (trigger doğurur / `default gen_random_uuid()`), gerekli yerlerde
-- alt-sorgu/temp tablo ile çekilir.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa62-0000-0000-0000-000000000001','authenticated','authenticated','owner-a62@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd62-0000-0000-0000-000000000001','authenticated','authenticated','owner-b62@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee62-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-a62@test.local', now());

insert into organizations (id, name, slug) values
  ('62101010-1010-1010-1010-101010101011','Okul A62','okul-a62-test'),
  ('62101010-1010-1010-1010-101010101012','Okul B62','okul-b62-test');

-- Otomatik "Merkez" lokasyonlarını sil, sabit id'li kendi lokasyonlarımızı aç
-- (61_bulletins_rpc.sql:39-45 kalıbı AYNEN).
delete from locations where organization_id in (
  '62101010-1010-1010-1010-101010101011','62101010-1010-1010-1010-101010101012'
);
insert into locations (id, organization_id, name) values
  ('62201010-0000-0000-0000-000000000001','62101010-1010-1010-1010-101010101011','Kampus 1 A62'),
  ('62201010-0000-0000-0000-000000000002','62101010-1010-1010-1010-101010101012','Kampus B62');

insert into organization_members (organization_id, user_id, role, status) values
  ('62101010-1010-1010-1010-101010101011','aaaaaa62-0000-0000-0000-000000000001','owner','active'),
  ('62101010-1010-1010-1010-101010101011','eeeeee62-0000-0000-0000-000000000001','admin','active'),
  ('62101010-1010-1010-1010-101010101012','dddddd62-0000-0000-0000-000000000001','owner','active');

-- admin-l1-a62 (D8 davranışsal kanıtı: yapılandırma tablolarında lokasyon
-- daraltması YOK — Bölüm E'de org-geneli GÖRÜR). Tarihçe: o tarihte
-- `org_member_default_location` trigger'ı
-- (20260811100000_g20_lokasyon_temel.sql:239-270) bu üyeliği OTOMATİK L1'e
-- bağlıyordu (user_locations); trigger ve tablo Y5-4'te kalktı, kampüs
-- ataması yok — yönetici okulun bütün kampüslerini görür.

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('62401000-0000-0000-0000-000000000001','62101010-1010-1010-1010-101010101011','Cocuk62','Main','2022-01-01','active'),
  ('62401000-0000-0000-0000-000000000002','62101010-1010-1010-1010-101010101012','Cocuk62','OrgB','2022-01-02','active');

insert into guardians (id, organization_id, full_name, phone) values
  ('62501000-0000-0000-0000-000000000001','62101010-1010-1010-1010-101010101011','Veli62 Parent','05620000001');

-- Auto-doğan şablon/kural id'lerini yakala (org_default_alert_config
-- trigger'ı organizations INSERT anında her iki org için de tetiklendi).
create temporary table t62_ids as
select
  (select id from attendance_alert_rules where organization_id = '62101010-1010-1010-1010-101010101011' and bildirim_tipi = 'resmi_yazi') as rule_resmi_a,
  (select id from attendance_alert_templates where organization_id = '62101010-1010-1010-1010-101010101011' and tip = 'resmi_yazi') as tmpl_resmi_a;

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği). 2 org x 1
-- şablon = 2, 2 org x 1 kural = 2 (org_default_alert_config trigger'ının
-- pozitif kanıtı — D7).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from attendance_alert_templates
     where organization_id in ('62101010-1010-1010-1010-101010101011','62101010-1010-1010-1010-101010101012')$$,
  array[2], 'sigorta#0: fikstur sonrasi attendance_alert_templates satir sayisi 2 (2 org x 1 sablon, trigger ile dogdu)'); -- 1
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('62101010-1010-1010-1010-101010101011','62101010-1010-1010-1010-101010101012')$$,
  array[2], 'sigorta#0: fikstur sonrasi attendance_alert_rules satir sayisi 2 (2 org x 1 kural, trigger ile dogdu)'); -- 2

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','attendance_alert_templates','attendance_alert_templates tablosu var'); -- 3
select has_table('public','attendance_alert_rules','attendance_alert_rules tablosu var'); -- 4
select has_table('public','attendance_alerts','attendance_alerts tablosu var'); -- 5

select has_column('public','attendance_alert_templates','organization_id','templates.organization_id kolonu var'); -- 6
select has_column('public','attendance_alert_templates','id','templates.id kolonu var'); -- 7
select has_column('public','attendance_alert_templates','tip','templates.tip kolonu var'); -- 8
select has_column('public','attendance_alert_templates','icerik','templates.icerik kolonu var'); -- 9
select has_column('public','attendance_alert_templates','created_at','templates.created_at kolonu var'); -- 10
select has_column('public','attendance_alert_templates','updated_at','templates.updated_at kolonu var'); -- 11

select has_column('public','attendance_alert_rules','organization_id','rules.organization_id kolonu var'); -- 12
select has_column('public','attendance_alert_rules','id','rules.id kolonu var'); -- 13
select has_column('public','attendance_alert_rules','location_id','rules.location_id kolonu var'); -- 14
select has_column('public','attendance_alert_rules','esik_gun_sayisi','rules.esik_gun_sayisi kolonu var'); -- 15
select has_column('public','attendance_alert_rules','sayim_tipi','rules.sayim_tipi kolonu var'); -- 16
select has_column('public','attendance_alert_rules','bildirim_tipi','rules.bildirim_tipi kolonu var'); -- 17
select has_column('public','attendance_alert_rules','sablon_id','rules.sablon_id kolonu var'); -- 18
select has_column('public','attendance_alert_rules','aktif','rules.aktif kolonu var'); -- 19
select has_column('public','attendance_alert_rules','created_at','rules.created_at kolonu var'); -- 20
select has_column('public','attendance_alert_rules','updated_at','rules.updated_at kolonu var'); -- 21

select has_column('public','attendance_alerts','organization_id','alerts.organization_id kolonu var'); -- 22
select has_column('public','attendance_alerts','id','alerts.id kolonu var'); -- 23
select has_column('public','attendance_alerts','child_id','alerts.child_id kolonu var'); -- 24
select has_column('public','attendance_alerts','rule_id','alerts.rule_id kolonu var'); -- 25
select has_column('public','attendance_alerts','donem','alerts.donem kolonu var'); -- 26
select has_column('public','attendance_alerts','tetiklenme_tarihi','alerts.tetiklenme_tarihi kolonu var'); -- 27
select has_column('public','attendance_alerts','devamsizlik_gun_sayisi','alerts.devamsizlik_gun_sayisi kolonu var'); -- 28
select has_column('public','attendance_alerts','alici_guardian_id','alerts.alici_guardian_id kolonu var'); -- 29
select has_column('public','attendance_alerts','kanal','alerts.kanal kolonu var'); -- 30
select has_column('public','attendance_alerts','durum','alerts.durum kolonu var'); -- 31
select has_column('public','attendance_alerts','test_modu','alerts.test_modu kolonu var'); -- 32
select has_column('public','attendance_alerts','gonderim_tarihi','alerts.gonderim_tarihi kolonu var'); -- 33
select has_column('public','attendance_alerts','saglayici_yanit','alerts.saglayici_yanit kolonu var'); -- 34
select has_column('public','attendance_alerts','hata_mesaji','alerts.hata_mesaji kolonu var'); -- 35
select has_column('public','attendance_alerts','belge_path','alerts.belge_path kolonu var'); -- 36
select has_column('public','attendance_alerts','iptal_notu','alerts.iptal_notu kolonu var'); -- 37
select has_column('public','attendance_alerts','created_at','alerts.created_at kolonu var'); -- 38

select ok(
  exists(select 1 from pg_constraint where conname='attendance_alerts_org_child_rule_donem_key' and contype='u'),
  'Yapi: attendance_alerts_org_child_rule_donem_key UNIQUE kisiti var'); -- 39
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_templates_tip_unique' and contype='u'),
  'Yapi: attendance_alert_templates_tip_unique UNIQUE kisiti var'); -- 40
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_rules_org_id_unique' and contype='u'),
  'Yapi: attendance_alert_rules_org_id_unique UNIQUE kisiti var'); -- 41
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_templates_org_id_unique' and contype='u'),
  'Yapi: attendance_alert_templates_org_id_unique UNIQUE kisiti var'); -- 42
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alerts_org_id_unique' and contype='u'),
  'Yapi: attendance_alerts_org_id_unique UNIQUE kisiti var'); -- 43
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_rules_organization_id_sablon_id_fkey' and contype='f'),
  'Yapi: attendance_alert_rules bilesik FK (organization_id, sablon_id) -> templates var'); -- 44
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_rules_organization_id_location_id_fkey' and contype='f'),
  'Yapi: attendance_alert_rules bilesik FK (organization_id, location_id) -> locations var'); -- 45
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alerts_organization_id_child_id_fkey' and contype='f'),
  'Yapi: attendance_alerts bilesik FK (organization_id, child_id) -> children var'); -- 46
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alerts_organization_id_rule_id_fkey' and contype='f'),
  'Yapi: attendance_alerts bilesik FK (organization_id, rule_id) -> rules var'); -- 47

-- K-1 (Opus incelemesi): dört bileşik FK'nin `on delete` YAZILMAMIŞ olmasi
-- (`confdeltype='a'` — NO ACTION, Postgres varsayılanı) migration başlığında
-- yalnız YORUMLA belgeleniyordu; burada pg_constraint'ten DOĞRUDAN doğrulanır.
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_rules_organization_id_sablon_id_fkey' and confdeltype='a'),
  'K-1: rules->templates bilesik FK confdeltype=a (NO ACTION, on delete YAZILMAMIS)'); -- 48
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alert_rules_organization_id_location_id_fkey' and confdeltype='a'),
  'K-1: rules->locations bilesik FK confdeltype=a (NO ACTION, on delete YAZILMAMIS)'); -- 49
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alerts_organization_id_child_id_fkey' and confdeltype='a'),
  'K-1: alerts->children bilesik FK confdeltype=a (NO ACTION, on delete YAZILMAMIS)'); -- 50
select ok(
  exists(select 1 from pg_constraint where conname='attendance_alerts_organization_id_rule_id_fkey' and confdeltype='a'),
  'K-1: alerts->rules bilesik FK confdeltype=a (NO ACTION, on delete YAZILMAMIS)'); -- 51

select ok(
  exists(
    select 1 from pg_constraint
    where conname = 'attendance_alerts_org_child_rule_donem_key'
      and pg_get_constraintdef(oid) ilike '%organization_id, child_id, rule_id, donem%'
      and pg_get_constraintdef(oid) not ilike '%where%'
  ),
  'Yapi (tanim-bazli): attendance_alerts_org_child_rule_donem_key TAM unique - PARTIAL DEGIL (D9 kaniti)'); -- 52
-- G24 Görev 4 (Ö-2) — index yerini deferrable unique kısıta bıraktı
-- (20260816130000_g24_uyari_kural_deferrable.sql): kısıt `location_key`
-- generated stored kolonu üzerinde kurulur ve DEFERRABLE'dır (yalnız
-- save_alert_rules RPC'si içinde geçici erteleme alır — kart §3.A.4).
select ok(
  exists(
    select 1 from pg_constraint
    where conname = 'attendance_alert_rules_tekil_key' and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%location_key%'
      and pg_get_constraintdef(oid) ilike '%deferrable%'
  ),
  'Yapi (tanim-bazli, O-2): attendance_alert_rules_tekil_key location_key uzerinde DEFERRABLE unique kisit'); -- 53

select col_is_null('public','attendance_alert_rules','location_id','Yapi: attendance_alert_rules.location_id NULLABLE (D8 kaniti)'); -- 54

select ok(
  exists(select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
          where c.relname = 'attendance_alert_templates' and t.tgname = 'set_updated_at'),
  'Yapi (pozitif): attendance_alert_templates.set_updated_at trigger var'); -- 55
select ok(
  exists(select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
          where c.relname = 'attendance_alert_rules' and t.tgname = 'set_updated_at'),
  'Yapi (pozitif): attendance_alert_rules.set_updated_at trigger var'); -- 56
select ok(
  not exists(select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
              where c.relname = 'attendance_alerts' and t.tgname = 'set_updated_at'),
  'Yapi (negatif): attendance_alerts.set_updated_at trigger YOK (updated_at kolonu yok - append tablo)'); -- 57

select ok(
  exists(
    select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where c.relname = 'organizations' and t.tgname = 'org_default_alert_config'
      and t.tgtype & 2 = 0
  ),
  'Yapi: organizations.org_default_alert_config AFTER trigger olarak var'); -- 58

-- K-2 (Opus incelemesi): trigger'ın AFTER olması yeterli değil — hangi
-- olaya bağlı olduğu da doğrudan doğrulanır. `tgtype & 4 = 4` INSERT
-- bitinin set olduğunu gösterir (pg_trigger.tgtype bit alanı: 4 = INSERT).
select ok(
  exists(
    select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where c.relname = 'organizations' and t.tgname = 'org_default_alert_config'
      and t.tgtype & 4 = 4
  ),
  'K-2: organizations.org_default_alert_config INSERT olayina bagli (tgtype & 4 = 4)'); -- 59

select has_function('public','egitim_yili', array['date'], 'egitim_yili(date) fonksiyonu var'); -- 60

-- ════════════════════════════════════════════════════════════════════
-- B. egitim_yili(date) davranışı [D1].
-- ════════════════════════════════════════════════════════════════════
select is(public.egitim_yili('2026-09-01'::date), '2026-2027', 'egitim_yili: 1 Eylul 2026 -> 2026-2027'); -- 61
select is(public.egitim_yili('2026-12-31'::date), '2026-2027', 'egitim_yili: 31 Aralik 2026 -> 2026-2027'); -- 62
select is(public.egitim_yili('2027-01-15'::date), '2026-2027', 'egitim_yili: 15 Ocak 2027 -> 2026-2027'); -- 63
select is(public.egitim_yili('2027-08-31'::date), '2027-2028', 'egitim_yili: 31 Agustos 2027 -> 2027-2028 (G80 Agustos siniri)'); -- 64
select is(public.egitim_yili('2026-08-31'::date), '2026-2027', 'egitim_yili: 31 Agustos 2026 -> 2026-2027 (G80 Agustos siniri)'); -- 65
select ok(
  (select provolatile = 'i' from pg_proc where proname = 'egitim_yili' and pronamespace = 'public'::regnamespace),
  'egitim_yili: IMMUTABLE olarak isaretli (provolatile=i)'); -- 66

-- G80: Agustos siniri iki yakasi da acikca dogrulanir (65/64'un tamamlayicisi).
select is(public.egitim_yili('2026-08-01'::date), '2026-2027', 'G80: egitim_yili: 1 Agustos 2026 -> 2026-2027 (Agustos siniri)'); -- 130
select is(public.egitim_yili('2026-07-31'::date), '2025-2026', 'G80: egitim_yili: 31 Temmuz 2026 -> 2025-2026 (Agustos sinirindan ONCE)'); -- 131

-- ════════════════════════════════════════════════════════════════════
-- C. D7 tohumlama davranışı.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select esik_gun_sayisi, bildirim_tipi, sayim_tipi, location_id, aktif
     from attendance_alert_rules
    where organization_id = '62101010-1010-1010-1010-101010101011'
    order by esik_gun_sayisi$$,
  $$values (10,'resmi_yazi'::text,'toplam'::text,null::uuid,true)$$,
  'D7: org A62 varsayilan tek kurali TAM (10-resmi_yazi-toplam) esler'); -- 67

select is_empty(
  $$select 1 from attendance_alert_rules r
     join attendance_alert_templates t on t.id = r.sablon_id
    where r.organization_id <> t.organization_id$$,
  'D7: HICBIR kuralin sablon_id si BASKA org un sablonuna isaret etmiyor (capraz-org sizintisi yok)'); -- 68

-- 69 düştü (Y3-5b): varsayılan SMS şablonu artık doğmuyor.

select ok(
  (select icerik like '%[Veli Adı]%' and icerik like '%[Müdür Adı]%'
     from attendance_alert_templates
    where organization_id = '62101010-1010-1010-1010-101010101011' and tip = 'resmi_yazi'),
  'D7: resmi yazi sablonu [Veli Adı] ve [Müdür Adı] belirteclerini iceriyor'); -- 70

-- Trigger pozitifi: UCUNCU bir org acilinca 1 sablon + 1 kural OTOMATIK dogar.
insert into organizations (id, name, slug) values
  ('62101010-1010-1010-1010-101010101013','Okul C62','okul-c62-test');

select results_eq(
  $$select count(*)::int from attendance_alert_templates where organization_id = '62101010-1010-1010-1010-101010101013'$$,
  array[1], 'trigger pozitifi: yeni org C62 icin 1 sablon OTOMATIK dogdu'); -- 71
select results_eq(
  $$select count(*)::int from attendance_alert_rules where organization_id = '62101010-1010-1010-1010-101010101013'$$,
  array[1], 'trigger pozitifi: yeni org C62 icin 1 kural OTOMATIK dogdu'); -- 72
select results_eq(
  $$select count(*)::int from attendance_alert_templates
     where organization_id in ('62101010-1010-1010-1010-101010101011','62101010-1010-1010-1010-101010101012','62101010-1010-1010-1010-101010101013')$$,
  array[3], 'sigorta: C62 acildiktan sonra toplam sablon sayisi 3 (3 org x 1)'); -- 73
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('62101010-1010-1010-1010-101010101011','62101010-1010-1010-1010-101010101012','62101010-1010-1010-1010-101010101013')$$,
  array[3], 'sigorta: C62 acildiktan sonra toplam kural sayisi 3 (3 org x 1)'); -- 74

-- ════════════════════════════════════════════════════════════════════
-- D. Kısıt negatifleri (postgres rolünde — RLS bypass) + eşleşen
--    pozitifler. Bu bölümün sonunda org A62 attendance_alerts=6,
--    attendance_alert_rules=2, attendance_alert_templates=2 (SABIT —
--    Bölüm E/F bu sayılarla çalışır; ikinci şablon doğrudan eklenen SMS
--    şablonu fikstürüdür).
-- ════════════════════════════════════════════════════════════════════

-- ── D9 [attendance_alerts_org_child_rule_donem_key] — TAM unique, iptal KALICI.
select lives_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2026-2027','2026-10-01',5,'sms'
    from t62_ids$$,
  'D9 (kurulum): ilk uyari satiri acildi (2026-2027 donemi)'); -- 75

select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2026-2027','2026-10-05',6,'sms'
    from t62_ids$$,
  '23505', null, 'D9 (negatif): AYNI (org,child,rule,donem) icin ikinci insert reddedilir'); -- 76

select lives_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2027-2028','2027-10-01',5,'sms'
    from t62_ids$$,
  'D9 (eslesen pozitif): FARKLI donem (2027-2028) ile ikinci satir SERBEST'); -- 77

update attendance_alerts set durum = 'iptal', iptal_notu = 'test iptali'
 where organization_id = '62101010-1010-1010-1010-101010101011'
   and child_id = '62401000-0000-0000-0000-000000000001'
   and donem = '2026-2027';

select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2026-2027','2026-11-01',7,'sms'
    from t62_ids$$,
  '23505', null, 'D9 (negatif - kalicilik): IPTAL edilmis satirdan sonra bile AYNI dortlu YENIDEN ACILAMAZ'); -- 78

-- ── donem biçim CHECK'i.
select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2026','2026-10-01',5,'sms'
    from t62_ids$$,
  '23514', null, 'CHECK (negatif): donem "2026" bicim disi -> reddedilir'); -- 79

select lives_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2028-2029','2028-10-01',5,'sms'
    from t62_ids$$,
  'CHECK (pozitif): donem "2028-2029" gecerli bicim -> lives_ok'); -- 80

-- ── devamsizlik_gun_sayisi CHECK'i.
select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2029-2030','2029-10-01',0,'sms'
    from t62_ids$$,
  '23514', null, 'CHECK (negatif): devamsizlik_gun_sayisi = 0 reddedilir'); -- 81

select lives_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2029-2030','2029-10-01',1,'sms'
    from t62_ids$$,
  'CHECK (pozitif): devamsizlik_gun_sayisi = 1 gecerli -> lives_ok'); -- 82

-- ── durum CHECK'i.
select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2030-2031','2030-10-01',5,'sms','yollandi'
    from t62_ids$$,
  '23514', null, 'CHECK (negatif): durum "yollandi" liste disi -> reddedilir'); -- 83

select lives_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2030-2031','2030-10-01',5,'sms','gonderildi'
    from t62_ids$$,
  'CHECK (pozitif): durum "gonderildi" gecerli -> lives_ok'); -- 84

-- ── kanal / bildirim_tipi CHECK'leri (D6/kartın "en az ikisi" şartı).
select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2031-2032','2031-10-01',5,'faks'
    from t62_ids$$,
  '23514', null, 'CHECK (negatif): kanal "faks" liste disi -> reddedilir'); -- 85

select throws_ok(
  $$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    select '62101010-1010-1010-1010-101010101011', null, 3, 'toplam', 'faks', tmpl_resmi_a
    from t62_ids$$,
  '23514', null, 'CHECK (negatif): bildirim_tipi "faks" liste disi -> reddedilir'); -- 86

-- ── esik_gun_sayisi CHECK'i.
select throws_ok(
  $$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    select '62101010-1010-1010-1010-101010101011', null, 0, 'toplam', 'resmi_yazi', tmpl_resmi_a
    from t62_ids$$,
  '23514', null, 'CHECK (negatif): esik_gun_sayisi = 0 reddedilir'); -- 87

-- ── attendance_alert_templates (organization_id, tip) UNIQUE.
select throws_ok(
  $$insert into attendance_alert_templates (organization_id, tip, icerik) values
    ('62101010-1010-1010-1010-101010101011','resmi_yazi','Ikinci resmi yazi sablonu denemesi')$$,
  '23505', null, 'UNIQUE (negatif): org basina kanal basina IKINCI sablon reddedilir'); -- 88

-- ── attendance_alert_rules_tekil_idx (coalesce'li expression unique).
select throws_ok(
  $$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    select '62101010-1010-1010-1010-101010101011', null, 10, 'toplam', 'resmi_yazi', tmpl_resmi_a
    from t62_ids$$,
  '23505', null, 'UNIQUE (negatif): AYNI org-genel kural (10-resmi_yazi-toplam) IKINCI kez acilamiyor (attendance_alert_rules_tekil_idx)'); -- 89

select lives_ok(
  $$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    select '62101010-1010-1010-1010-101010101011', '62201010-0000-0000-0000-000000000001', 10, 'toplam', 'resmi_yazi', tmpl_resmi_a
    from t62_ids$$,
  'UNIQUE (eslesen pozitif): AYNI degerler ama location_id=L1 ile kampuse-ozel kural MESRU -> lives_ok'); -- 90

-- K-6 (Opus incelemesi) — ⚠ UYARI: aşağıdaki UPDATE org A62'ye doğrudan
-- eklenen SMS şablonu fikstürünün `icerik`ini KALICI olarak `repeat('a', 500)`
-- ile EZER (rollback dosya sonunda). Bu noktadan sonra o fikstür şablonunun
-- ICERIGI ÇÖPTÜR — icerik assert'i BU SATIRDAN SONRAYA EKLENMEZ (D7 belirteç
-- kontrolleri, ör. resmi yazı şablonu iddiası #70, bu bloktan ÖNCE, yukarıda
-- kalmalıdır). Varsayılan resmi yazı şablonuna DOKUNULMAZ.
-- Y3-5b: varsayılan SMS şablonu artık doğmuyor; tablo kısıtı sms tipini hâlâ
-- kabul ettiğinden uzunluk CHECK'i doğrudan eklenen fikstür şablonunda ölçülür.
-- ── icerik uzunluk CHECK'i (UPDATE ile — doğrudan eklenen fikstür üzerinde).
insert into attendance_alert_templates (organization_id, tip, icerik) values
  ('62101010-1010-1010-1010-101010101011','sms','Dogrudan fikstur');
select throws_ok(
  $$update attendance_alert_templates set icerik = repeat('a', 501)
     where organization_id = '62101010-1010-1010-1010-101010101011' and tip = 'sms'$$,
  '23514', null, 'CHECK (negatif): sms sablonu icerik 501 karakter -> reddedilir'); -- 91

select lives_ok(
  $$update attendance_alert_templates set icerik = repeat('a', 500)
     where organization_id = '62101010-1010-1010-1010-101010101011' and tip = 'sms'$$,
  'CHECK (pozitif): sms sablonu icerik 500 karakter -> lives_ok'); -- 92

-- ── Çapraz-org bileşik FK (attendance_alerts_organization_id_child_id_fkey).
select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000002', rule_resmi_a, '2032-2033','2032-10-01',5,'sms'
    from t62_ids$$,
  '23503', null, 'BILESIK FK (negatif): org A62 kimligiyle org B62 nin cocuguna uyari acilamaz (capraz-org)'); -- 93

select lives_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    select '62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001', rule_resmi_a, '2032-2033','2032-10-01',5,'sms'
    from t62_ids$$,
  'BILESIK FK (eslesen pozitif): AYNI org un cocuguyla uyari acilabilir -> lives_ok'); -- 94

-- ════════════════════════════════════════════════════════════════════
-- E. İzolasyon + rol daralması (authenticated rolünde, RLS aktif). Veri
--    bu noktadan sonra SABIT: org A62 attendance_alerts=6, rules=2,
--    templates=2; org B62 tümü 0 (hiç uyarı/ek kural açılmadı).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"aaaaaa62-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from attendance_alerts$$,
  array[6], 'izolasyon (pozitif): owner A62 org A62 nin TUM attendance_alerts satirlarini (6) gorur'); -- 95

select set_config('request.jwt.claims','{"sub":"dddddd62-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from attendance_alerts$$,
  array[0], 'izolasyon (negatif): owner B62 org A62 nin satirlarini GOREMEZ (kendi org unda 0 satir var)'); -- 96

-- Y5-4b: (97)–(105) öğretmen / veli / muhasebe rol daralması iddiaları silindi.

select set_config('request.jwt.claims','{"sub":"eeeeee62-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from attendance_alerts$$,
  array[6], 'D8 kaniti (pozitif): admin A62 (yalniz L1 e atanmis) TUM org-geneli attendance_alerts i gorur (lokasyon daraltmasi YOK)'); -- 106
select results_eq(
  $$select count(*)::int from attendance_alert_rules$$,
  array[2], 'D8 kaniti (pozitif): admin A62 (yalniz L1 e atanmis) TUM org-geneli attendance_alert_rules i gorur'); -- 107
select results_eq(
  $$select count(*)::int from attendance_alert_templates$$,
  array[2], 'D8 kaniti (pozitif): admin A62 (yalniz L1 e atanmis) TUM org-geneli attendance_alert_templates i gorur'); -- 108
reset role;

-- ════════════════════════════════════════════════════════════════════
-- F. Yazma kilidi + ACL.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa62-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal)
    values ('62101010-1010-1010-1010-101010101011','62401000-0000-0000-0000-000000000001',
            (select id from attendance_alert_rules limit 1),'2033-2034','2033-10-01',5,'sms')$$,
  '42501', null, 'yazma kilidi: authenticated attendance_alerts a INSERT edemez'); -- 109
select throws_ok(
  $$update attendance_alerts set durum = 'iptal' where organization_id = '62101010-1010-1010-1010-101010101011'$$,
  '42501', null, 'yazma kilidi: authenticated attendance_alerts i UPDATE edemez'); -- 110
select throws_ok(
  $$delete from attendance_alerts where organization_id = '62101010-1010-1010-1010-101010101011'$$,
  '42501', null, 'yazma kilidi: authenticated attendance_alerts tan DELETE edemez'); -- 111
select throws_ok(
  $$insert into attendance_alert_templates (organization_id, tip, icerik) values
    ('62101010-1010-1010-1010-101010101011','sms','deneme')$$,
  '42501', null, 'yazma kilidi: authenticated attendance_alert_templates a INSERT edemez'); -- 112
select throws_ok(
  $$insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id)
    values ('62101010-1010-1010-1010-101010101011', null, 99, 'toplam', 'sms', (select id from attendance_alert_templates limit 1))$$,
  '42501', null, 'yazma kilidi: authenticated attendance_alert_rules a INSERT edemez'); -- 113
reset role;

select is(has_table_privilege('anon','attendance_alert_templates','select'), false,
  'ACL: anon attendance_alert_templates a SELECT dahi yapamaz'); -- 114
select is(has_table_privilege('anon','attendance_alert_rules','select'), false,
  'ACL: anon attendance_alert_rules a SELECT dahi yapamaz'); -- 115
select is(has_table_privilege('anon','attendance_alerts','select'), false,
  'ACL: anon attendance_alerts a SELECT dahi yapamaz'); -- 116

-- K-5 (Opus incelemesi): yukarıdaki üç anon-negatifin K4 gereği eşleşen
-- POZİTİFİ — authenticated üç tabloda da SELECT alabilmeli (RLS erişimi
-- policy'de daraltılır, GRANT seviyesinde ise açık olmalıdır).
select is(has_table_privilege('authenticated','attendance_alert_templates','select'), true,
  'K-5 (eslesen pozitif): authenticated attendance_alert_templates a SELECT yapabilir'); -- 117
select is(has_table_privilege('authenticated','attendance_alert_rules','select'), true,
  'K-5 (eslesen pozitif): authenticated attendance_alert_rules a SELECT yapabilir'); -- 118
select is(has_table_privilege('authenticated','attendance_alerts','select'), true,
  'K-5 (eslesen pozitif): authenticated attendance_alerts a SELECT yapabilir'); -- 119

select is(has_function_privilege('anon','public.egitim_yili(date)','execute'), false,
  'ACL: anon egitim_yili yi cagiramaz'); -- 120
select is(has_function_privilege('authenticated','public.egitim_yili(date)','execute'), true,
  'ACL (eslesen pozitif): authenticated egitim_yili yi cagirabilir'); -- 121

select is(has_function_privilege('anon','public.role_can(text,text)','execute'), true,
  'ACL (ISTISNA bekcisi): anon role_can i cagirabilir - revoke EKLENIRSE burasi kirmiziya duser (policy degerlendirmesi cokerdi)'); -- 122

-- ════════════════════════════════════════════════════════════════════
-- G. role_can yeni anahtarı — policy bağlamında ayrıca anlamlı (43_role_
--    can.sql'deki 4 assert ile kasıtlı örtüşme var).
-- ════════════════════════════════════════════════════════════════════
select is(public.role_can('owner','attendance.alerts'), true, 'role_can: owner attendance.alerts gecer'); -- 123
select is(public.role_can('admin','attendance.alerts'), true, 'role_can: admin attendance.alerts gecer'); -- 124
select is(public.role_can('teacher','attendance.alerts'), false, 'role_can: teacher attendance.alerts GECEMEZ'); -- 125
select is(public.role_can('parent','attendance.alerts'), false, 'role_can: parent attendance.alerts GECEMEZ'); -- 126
select is(public.role_can('accounting','attendance.alerts'), false, 'role_can: accounting attendance.alerts GECEMEZ'); -- 127

-- ════════════════════════════════════════════════════════════════════
-- H. G24 Görev 4 (Ö-2) — location_key üretilmiş (generated stored) kolonu.
--    Numaralar sona eklendi (renumerasyon YOK — kart §3.A.4 emri).
-- ════════════════════════════════════════════════════════════════════
select has_column('public','attendance_alert_rules','location_key','O-2: attendance_alert_rules.location_key kolonu var'); -- 128
select ok(
  exists(
    select 1 from pg_attribute
    where attrelid = 'public.attendance_alert_rules'::regclass
      and attname = 'location_key' and attgenerated = 's'
  ),
  'O-2: location_key URETILMIS (generated stored, attgenerated=s)'); -- 129

select * from finish();
rollback;
