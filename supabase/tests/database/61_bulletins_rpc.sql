begin;
create extension if not exists pgtap with schema extensions;
select plan(95); -- Y2-2: 128→127 — "save_daily_bulletin: aktif abonelik yoksa abonelik_yok" iddiası kalktı (abonelik kapısı söküldü) · Y4-10: 127→107 — bulletin_reads, mark_bulletin_read ve bulletin_unread_summary düştü: 20 iddia kalktı (63, 67, F bölümü 68–81, ACL 107, 108, 120, 121); numaralar yeniden yazılmaz · Y5-3: 107→107 — öğretmen dalı düştü: role_can öğretmen iddiaları (5, 8, 10) false'a; öğretmenin kendi sınıfı için kaydet / yayımla / sil olumlu iddiaları (25, 47, 64) yetkisiz'e çevrildi, o adımlar ownerA61 ile fikstür adımı oldu; girdi, mükerrer, not, yeniden kaydet, durum ve çoklu not iddialarında çağıran ownerA61 (beklenenler aynı; 26'da created_by artık ownerA61) · Y5-4: 107→107 — kampüs–hesap eşlemesi kalktı; adminL1-61'in L2 yetkisiz iddiaları (39, 43, 57, 83) olumluya çevrildi (57 için ayrı L2 taslak fikstürü) · Y5-4b: 107→95 — rol dışı üyelik süpürmesi: teacher / parent / accounting üyelikleri ile onlarla koşan 12 iddia (14, 15, 25, 38, 42, 47, 56, 64, 82, 84, 96, 97) silindi; role_can iddiaları (5)-(11) postgres kimliğiyle durur; teacherA61 hesabı bülten yazarı ve foto RPC'lerinin kullanıcı argümanı olarak üyeliksiz durur

-- G23 Faz 3 — bülten RPC katmanı: role_can(bulletin.write) + 7 RPC. Kaynak:
-- G23 Faz 3 görev kartı (Opus) §6.12. İskelet: 60_bulletins_sema.sql başlık yorumu ve Kurulum bölümü
-- (iki-org fikstürü, begin;…rollback;, plan(N), org-scoped sigorta), 55_
-- driver_rpc.sql (ÜÇ KAPI negatif + ACL kilidi kalıbı).
--
-- ⚠ K4 anti-pattern (Faz 1-2'den devreden): children INSERT'leri sync_class_
-- membership_trg yüzünden OTOMATİK açık üyelik doğurur (started_on =
-- İstanbul-bugün). Her sayım org-scoped
-- (`where organization_id in (<A61>,<B61>)`).
--
-- Fikstür: org A61 (owner + admin[yalnız L1]) + org B61 (owner, çapraz-kiracı
-- hedefi). Y5-4b: teacher / accounting / parent üyelikleri kalktı; teacherA61
-- hesabı (bbbbbb61) üyeliksiz durur (bülten created_by, foto RPC argümanı).
-- İki lokasyonlu A61 (L1/L2) + tek lokasyonlu B61. 3 sınıf (SinifA61_1@L1 +
-- SinifA61_2@L2 + SinifB61_1). 8 çocuk (7 org A61, her biri TEK bir
-- senaryonun hedefi + 1 org B61).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa61-0000-0000-0000-000000000001','authenticated','authenticated','owner-a61@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb61-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a61@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd61-0000-0000-0000-000000000001','authenticated','authenticated','owner-b61@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffffff61-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-a61@test.local', now());

insert into organizations (id, name, slug) values
  ('61101010-1010-1010-1010-101010101011','Okul A61','okul-a61-test'),
  ('61101010-1010-1010-1010-101010101012','Okul B61','okul-b61-test');

delete from locations where organization_id in (
  '61101010-1010-1010-1010-101010101011','61101010-1010-1010-1010-101010101012'
);
insert into locations (id, organization_id, name) values
  ('61201010-0000-0000-0000-000000000001','61101010-1010-1010-1010-101010101011','Kampus 1 A61'),
  ('61201010-0000-0000-0000-000000000002','61101010-1010-1010-1010-101010101011','Kampus 2 A61'),
  ('61201010-0000-0000-0000-000000000003','61101010-1010-1010-1010-101010101012','Kampus B61');

insert into organization_members (organization_id, user_id, role, status) values
  ('61101010-1010-1010-1010-101010101011','aaaaaa61-0000-0000-0000-000000000001','owner','active'),
  ('61101010-1010-1010-1010-101010101011','ffffff61-0000-0000-0000-000000000001','admin','active'),
  ('61101010-1010-1010-1010-101010101012','dddddd61-0000-0000-0000-000000000001','owner','active');

-- admin-l1-a61: adı tarihseldir — Y5-4'ten beri (kampüs–hesap eşlemesi
-- kalktı) yönetici okulun BÜTÜN kampüslerini görür; satır yazılmaz.

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('61301000-0000-0000-0000-000000000001','61101010-1010-1010-1010-101010101011','SinifA61_1','2026-2027','61201010-0000-0000-0000-000000000001'),
  ('61301000-0000-0000-0000-000000000002','61101010-1010-1010-1010-101010101011','SinifA61_2','2026-2027','61201010-0000-0000-0000-000000000002'),
  ('61301000-0000-0000-0000-000000000003','61101010-1010-1010-1010-101010101012','SinifB61_1','2026-2027','61201010-0000-0000-0000-000000000003');


-- Çocuklar — her biri TEK bir senaryonun hedefi.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('61401000-0000-0000-0000-000000000001','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','Cocuk61','Main','2022-01-01','active'),         -- ChildMain61: not/oku/yayim senaryolari
  ('61401000-0000-0000-0000-000000000002','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000002','Cocuk61','OtherClass','2022-01-02','active'),    -- ChildOtherClass61: SinifA61_1 UYESI DEGIL
  ('61401000-0000-0000-0000-000000000003','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','Cocuk61','ConsentMissing','2022-01-03','active'),-- rizasiz -> listelenir
  ('61401000-0000-0000-0000-000000000004','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','Cocuk61','ConsentGranted','2022-01-04','active'),-- riza var -> dusher
  ('61401000-0000-0000-0000-000000000005','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','Cocuk61','OnLeave','2022-01-05','on_leave'),     -- on_leave -> kumeye DAHIL
  ('61401000-0000-0000-0000-000000000006','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','Cocuk61','Left','2022-01-06','left'),            -- left -> kumeye GIRMEZ
  ('61401000-0000-0000-0000-000000000007','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','Cocuk61','Deleted','2022-01-07','active');       -- deleted_at -> kumeye GIRMEZ (asagida set edilir)

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('61401000-0000-0000-0000-000000000021','61101010-1010-1010-1010-101010101012','61301000-0000-0000-0000-000000000003','Cocuk61','OrgB','2022-01-21','active');

update children set deleted_at = now() where id = '61401000-0000-0000-0000-000000000007';

insert into guardians (id, organization_id, full_name, phone) values
  ('61501000-0000-0000-0000-000000000001','61101010-1010-1010-1010-101010101011','Veli61 A','05610000001');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact) values
  ('61101010-1010-1010-1010-101010101011','61401000-0000-0000-0000-000000000001','61501000-0000-0000-0000-000000000001','anne',true,true,true);

-- rıza fikstürü: ConsentGranted61'e açık 'photo' rızası.
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel) values
  ('61101010-1010-1010-1010-101010101011','child','61401000-0000-0000-0000-000000000004','photo','v1.0',true,'panel');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 anti-pattern gereği).
-- 7 org-A61 çocuğu (Deleted61 dahil, trigger deleted_at güncellemesinde de
-- açık üyeliği kapatmaz çünkü class_id hâlâ dolu — yalnız deleted_at UPDATE
-- kolonuna dahil edildiğinde tetiklenir; burada UPDATE class_id/deleted_at
-- ile tetiklendi, açık üyelik KAPANDI) + 1 org-B61 çocuğu.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('61101010-1010-1010-1010-101010101011','61101010-1010-1010-1010-101010101012')$$,
  array[8], 'sigorta#0: fikstur sonrasi class_memberships satir sayisi 8 (7 org-A + 1 org-B)'); -- 1
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('61101010-1010-1010-1010-101010101011','61101010-1010-1010-1010-101010101012')
       and ended_on is null$$,
  array[7], 'sigorta#0b: Deleted61 disindaki 7 cocugun uyeligi ACIK (Deleted61 un kapandi)'); -- 2

-- ════════════════════════════════════════════════════════════════════
-- A. role_can — İSTİSNA duruşunun kanıtı.
-- ════════════════════════════════════════════════════════════════════
select is(public.role_can('owner','bulletin.write'), true, 'role_can: owner bulletin.write=true'); -- 3
select is(public.role_can('admin','bulletin.write'), true, 'role_can: admin bulletin.write=true'); -- 4
select is(public.role_can('teacher','bulletin.write'), false, 'role_can: teacher bulletin.write=false (Y5-3)'); -- 5
select is(public.role_can('parent','bulletin.write'), false, 'role_can: parent bulletin.write=false'); -- 6
select is(public.role_can('accounting','bulletin.write'), false, 'role_can: accounting bulletin.write=false'); -- 7
select is(public.role_can('teacher','report.write'), false, 'role_can regresyon: teacher report.write=false (Y5-3)'); -- 8
select is(public.role_can('admin','locations.manage'), true, 'role_can regresyon: admin locations.manage=true'); -- 9
select is(public.role_can('teacher','org.staff'), false, 'role_can regresyon: teacher org.staff=false (Y5-3)'); -- 10
select is(public.role_can('parent','org.settings'), false, 'role_can regresyon: parent org.settings=false'); -- 11
select is(public.role_can('owner','bilinmeyen.anahtar'), false, 'role_can regresyon: bilinmeyen anahtar false'); -- 12
select is(has_function_privilege('anon','public.role_can(text,text)','execute'), true,
  'ACL: role_can ISTISNA — anona ACIK KALMALI (~44 policy dogrudan cagirir)'); -- 13

-- ════════════════════════════════════════════════════════════════════
-- B. save_daily_bulletin — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- KAPI 1: rol. Y5-4b: parent (14) ve accounting (15) olumsuzları silindi.

-- KAPI 2: abonelik. Y2-2: "save_daily_bulletin: aktif abonelik yoksa abonelik_yok" (16) iddiası kalktı — abonelik kapısı söküldü.

-- KAPI 3: girdi (ownerA61 bağlamında — sekiz negatif; Y5-3: öğretmen rol kapısında düştüğü
-- için çağıran kurucuya taşındı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','   '))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: bos (trim sonrasi) title gecersiz_girdi'); -- 17
select throws_ok(
  format($$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title',%L))$$,
    repeat('a', 121)),
  'P0001','gecersiz_girdi','save_daily_bulletin: 121 karakter title gecersiz_girdi'); -- 18
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate','31 EKIM 2026 GECERSIZ','title','X'))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: gecersiz tarih metni gecersiz_girdi (ham 22007/22008 sizdirmaz)'); -- 19
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','X','content',jsonb_build_object('bilinmeyen_anahtar','deger')))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: bilinmeyen content anahtari gecersiz_girdi'); -- 20
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','X','content',jsonb_build_object('beslenme',jsonb_build_object('kahvalti','cok'))))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: beslenme.kahvalti=cok gecersiz_girdi'); -- 21
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','X','content',jsonb_build_object('uyku',jsonb_build_object('uyudu',true,'sure_dakika',999))))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: uyku.sure_dakika=999 gecersiz_girdi'); -- 22
select throws_ok(
  format($$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','X','childNotes',jsonb_build_array(jsonb_build_object('childId','61401000-0000-0000-0000-000000000001','note',%L))))$$,
    repeat('a', 501)),
  'P0001','gecersiz_girdi','save_daily_bulletin: 501 karakter not gecersiz_girdi'); -- 23
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','X','childNotes',jsonb_build_array(jsonb_build_object('childId','61401000-0000-0000-0000-000000000001','note','a'),jsonb_build_object('childId','61401000-0000-0000-0000-000000000001','note','b'))))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: ayni childId iki kez gecersiz_girdi'); -- 24
reset role;

-- Y5-4b: (25) teacherA61 olumsuzu silindi.

-- Geçerli çağrı (ownerA61; Y5-3 öncesi teacherA61) — bir satır yazar (fikstür adımı).
do $$
declare v_id uuid;
begin
  perform set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
  v_id := public.save_daily_bulletin(jsonb_build_object(
    'organizationId','61101010-1010-1010-1010-101010101011',
    'classId','61301000-0000-0000-0000-000000000001',
    'bulletinDate',((now() at time zone 'Europe/Istanbul')::date)::text,
    'title','Bugunku Bulten61',
    'content', jsonb_build_object('etkinlikler','Oyun oynadik')
  ));
  if v_id is null then
    raise exception 'save_daily_bulletin uuid donmedi';
  end if;
  perform set_config('pgtap.bulletin_today_id', v_id::text, false);
end;
$$;
select results_eq(
  format($$select created_by, status from daily_bulletins where id = %L$$, current_setting('pgtap.bulletin_today_id')::uuid),
  $$values ('aaaaaa61-0000-0000-0000-000000000001'::uuid, 'draft'::text)$$,
  'save_daily_bulletin: created_by=auth.uid() ve status=draft'); -- 26
select results_eq(
  format($$select location_id from daily_bulletins where id = %L$$, current_setting('pgtap.bulletin_today_id')::uuid),
  $$values ('61201010-0000-0000-0000-000000000001'::uuid)$$,
  'save_daily_bulletin: location_id trigger ile SinifA61_1 in lokasyonundan geldi'); -- 27

-- Mükerrer: AYNI sınıf+tarih ikinci çağrı → mukerrer_bulten. Y5-3: bu bölümden (37'ye dek)
-- çağıran ownerA61 (öğretmen rol kapısında düşer).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','Cakisan Bulten'))$$,
  'P0001','mukerrer_bulten','save_daily_bulletin: ayni sinif+tarih ikinci INSERT mukerrer_bulten (ham 23505 SIZMAZ)'); -- 28
-- Aynı sınıf FARKLI tarih → lives_ok.
select lives_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',((now() at time zone 'Europe/Istanbul')::date - 20)::text,'title','Farkli Tarih Bulten'))$$,
  'save_daily_bulletin: ayni sinif FARKLI tarih lives_ok (unique fazla kisitlamiyor)'); -- 29
reset role;

-- Sınıfın açık üyesi OLMAYAN çocuk için not → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','id',%L,'classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','Bugunku Bulten61','childNotes',jsonb_build_array(jsonb_build_object('childId','61401000-0000-0000-0000-000000000002','note','Baska sinifin cocugu'))))$$,
    current_setting('pgtap.bulletin_today_id')::uuid),
  'P0001','gecersiz_girdi','save_daily_bulletin: sinifin acik uyesi OLMAYAN cocuk icin not gecersiz_girdi'); -- 30
reset role;

-- Not yazılır → satır VAR.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','id',%L,'classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','Bugunku Bulten61','childNotes',jsonb_build_array(jsonb_build_object('childId','61401000-0000-0000-0000-000000000001','note','Ilk not'))))$$,
    current_setting('pgtap.bulletin_today_id')::uuid),
  'save_daily_bulletin: not yazma cagrisi lives_ok'); -- 31
reset role;
select results_eq(
  format($$select count(*)::int from bulletin_child_notes where bulletin_id = %L$$, current_setting('pgtap.bulletin_today_id')::uuid),
  array[1], 'save_daily_bulletin: not yazildiktan sonra bulletin_child_notes satiri VAR (1)'); -- 32

-- Notu güncelleme (aynı childId, farklı metin) → tek satır kalır, note yeni değer.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','id',%L,'classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','Bugunku Bulten61','childNotes',jsonb_build_array(jsonb_build_object('childId','61401000-0000-0000-0000-000000000001','note','Guncellenmis not'))))$$,
    current_setting('pgtap.bulletin_today_id')::uuid),
  'save_daily_bulletin: not guncelleme cagrisi lives_ok'); -- 33
reset role;
select results_eq(
  format($$select count(*)::int from bulletin_child_notes where bulletin_id = %L$$, current_setting('pgtap.bulletin_today_id')::uuid),
  array[1], 'save_daily_bulletin: not guncellemesi TEK satir kalir (unique upsert kaniti)'); -- 34
select results_eq(
  format($$select note from bulletin_child_notes where bulletin_id = %L$$, current_setting('pgtap.bulletin_today_id')::uuid),
  $$values ('Guncellenmis not'::text)$$,
  'save_daily_bulletin: not YENI degerle guncellendi'); -- 35

-- Aynı çağrı notsuz tekrarlanır → satır SİLİNDİ (tam-liste semantiği).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','id',%L,'classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','Bugunku Bulten61','childNotes',jsonb_build_array()))$$,
    current_setting('pgtap.bulletin_today_id')::uuid),
  'save_daily_bulletin: notsuz tekrar cagri lives_ok'); -- 36
reset role;
select results_eq(
  format($$select count(*)::int from bulletin_child_notes where bulletin_id = %L$$, current_setting('pgtap.bulletin_today_id')::uuid),
  array[0], 'save_daily_bulletin: notsuz tekrar cagriyla satir SILINDI (tam-liste semantigi)'); -- 37

-- ════════════════════════════════════════════════════════════════════
-- C. Sınıf/lokasyon daraltmaları.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: (38) teacher başka sınıf olumsuzu silindi.

-- Y5-4: admin okulun öbür kampüsünde (L2) de bülten kaydeder — çıplak çağrı,
-- etki aşağıdaki iddiayla ölçülür.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000002','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','L2 Admin Bulten'));
select results_eq(
  $$select count(*)::int from daily_bulletins where class_id = '61301000-0000-0000-0000-000000000002' and title = 'L2 Admin Bulten'$$,
  array[1], 'Y5-4 kampus: save_daily_bulletin adminL1-61 okulun obur kampusundeki (L2) sinif icin bulten kaydeder'); -- 39
-- admin erişimindeki lokasyonda (L1, teacher'ın sınıfı DEĞİL) → geçer (eşleşen pozitif).
select lives_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','classId','61301000-0000-0000-0000-000000000001','bulletinDate',((now() at time zone 'Europe/Istanbul')::date - 21)::text,'title','Admin L1 Erisimli'))$$,
  'save_daily_bulletin: adminL1-61 erisimindeki lokasyonda (L1) lives_ok (owns-class disiplinine tabi DEGIL)'); -- 40
reset role;

-- Çapraz-org: org B'nin owner'ı org A'nın sınıfı için çağırır → gecersiz_girdi (org-korelasyon guard'ı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101012','classId','61301000-0000-0000-0000-000000000001','bulletinDate',(now() at time zone 'Europe/Istanbul')::date::text,'title','Capraz Org'))$$,
  'P0001','gecersiz_girdi','save_daily_bulletin: capraz-org (B org id + A sinif id) gecersiz_girdi (org-korelasyon guard i)'); -- 41
reset role;

-- ════════════════════════════════════════════════════════════════════
-- D. "Güncellendi" tutarlılığı (karar b) + Yayım makinesi (publish_bulletin).
--    BulletinDraft61 — teacherA61 kendi sınıfına ait taze bir taslak.
-- ════════════════════════════════════════════════════════════════════

insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title, content) values
  ('61701000-0000-0000-0000-000000000001','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','bbbbbb61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 22,'draft','Yayimlanacak Bulten61','{}'::jsonb);

-- L2 taslağı (Y5-4b: teacher başka sınıf olumsuzu (42) silindi; taslak (43)
-- için durur).
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('61701000-0000-0000-0000-000000000002','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000002','aaaaaa61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 23,'draft','Baska Sinif Taslak61');

-- Y5-4: admin okulun öbür kampüsündeki (L2) taslağı yayımlar — çıplak çağrı +
-- durum ölçümü.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.publish_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000002');
reset role;
select is(
  (select status from daily_bulletins where id = '61701000-0000-0000-0000-000000000002'),
  'published', 'Y5-4 kampus: publish_bulletin adminL1-61 okulun obur kampusundeki (L2) taslagi yayimlar'); -- 43

-- admin erişimindeki lokasyonda (L1) geçer — eşleşen POZİTİF (kontrolör
-- I-1 bulgusu: yukarıdaki negatif TEK BAŞINA else/lokasyon dalının
-- kısıtlayıcı yönde bozuk olmadığını KANITLAMAZ — aynı admin, ERİŞEBİLDİĞİ
-- bir lokasyonda başarıyla yayımlayabilmeli).
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('61701000-0000-0000-0000-000000000008','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','bbbbbb61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 31,'draft','Admin Yayim Testi61');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.publish_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000008')$$,
  'publish_bulletin: adminL1-61 erisimindeki lokasyonda (L1) basariyla yayimlar (esleşen pozitif, I-1 kapanisi)'); -- 44
reset role;
select ok(
  (select status = 'published' from daily_bulletins where id = '61701000-0000-0000-0000-000000000008'),
  'publish_bulletin: adminL1-61 nin yayimladigi bulten GERCEKTEN published oldu'); -- 45

-- Var olmayan id → gecersiz_girdi. Y5-3: çağıran ownerA61 (öğretmen rol kapısında düşer).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.publish_bulletin('61101010-1010-1010-1010-101010101011','99999999-9999-9999-9999-999999999999')$$,
  'P0001','gecersiz_girdi','publish_bulletin: var olmayan id gecersiz_girdi'); -- 46
reset role;

-- Y5-4b: (47) teacherA61 olumsuzu silindi.

-- draft → published (ownerA61 — fikstür adımı); updated_at=published_at (rozet çıkmaz).
do $$
begin
  perform set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
  perform public.publish_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000001');
end;
$$;
select ok(
  (select status = 'published' and published_at is not null from daily_bulletins where id = '61701000-0000-0000-0000-000000000001'),
  'publish_bulletin: status=published ve published_at doldu'); -- 48
select ok(
  (select updated_at = published_at from daily_bulletins where id = '61701000-0000-0000-0000-000000000001'),
  'publish_bulletin: yayim aninda updated_at = published_at (rozet cikmaz, ayni transaction)'); -- 49

-- İkinci publish → gecersiz_durum; published_at DEĞİŞMEDİ.
do $$
declare v_before timestamptz;
begin
  select published_at into v_before from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';
  perform set_config('pgtap.published_at_before', v_before::text, false);
end;
$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.publish_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000001')$$,
  'P0001','gecersiz_durum','publish_bulletin: IKINCI publish gecersiz_durum'); -- 50
reset role;
select results_eq(
  format($$select published_at::text from daily_bulletins where id = '61701000-0000-0000-0000-000000000001'$$),
  $$values (current_setting('pgtap.published_at_before'))$$,
  'publish_bulletin: ikinci (reddedilen) cagridan sonra published_at DEGISMEDI'); -- 51

-- "Güncellendi" tutarlılığı — no-op resubmit updated_at DEĞİŞMEZ.
-- NOT (pgTAP tek-transaction kısıtı): tüm dosya begin;…rollback; İÇİNDE tek
-- bir transaction'da koşar — Postgres'te now()/CURRENT_TIMESTAMP transaction
-- BAŞLANGICINA sabittir (dosya boyunca DEĞİŞMEZ), bu yüzden "updated_at
-- ilerledi mi" sorusu zaman damgası KARŞILAŞTIRMASIYLA değil, satırın
-- GERÇEKTEN bir UPDATE'e uğrayıp uğramadığının kanıtı olan `cmin` sistem
-- kolonuyla (satır sürüm numarası — HER UPDATE'te değişir, değer AYNI
-- kalsa bile) doğrulanır. Bu, "UPDATE hiç atılmadı" iddiasını zaman damgası
-- karşılaştırmasından DAHA GÜÇLÜ kanıtlar (sahte-yeşil riski yok).
do $$
declare v_cmin_before text;
begin
  select cmin::text into v_cmin_before from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';
  perform set_config('pgtap.cmin_before_noop', v_cmin_before, false);
end;
$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','id','61701000-0000-0000-0000-000000000001','classId','61301000-0000-0000-0000-000000000001','bulletinDate',((now() at time zone 'Europe/Istanbul')::date - 22)::text,'title','Yayimlanacak Bulten61','content',jsonb_build_object()))$$,
  'save_daily_bulletin: yayimli bultende AYNI icerikle no-op resubmit lives_ok'); -- 52
reset role;
select results_eq(
  $$select (cmin::text = current_setting('pgtap.cmin_before_noop')) from daily_bulletins where id = '61701000-0000-0000-0000-000000000001'$$,
  array[true],
  'save_daily_bulletin: no-op resubmit sonrasi satir HIC UPDATE edilmedi (cmin degismedi — is distinct from kaniti, updated_at KORUNDU)'); -- 53

-- Yayımlı bültende GERÇEK içerik değişimi → satır GERÇEKTEN UPDATE edilir
-- (cmin degisir — production'da farklı transaction'larda bu, updated_at'in
-- published_at'ten SONRAKİ bir now()'a ilerlemesi anlamına gelir; cmin
-- degisimi bu UPDATE'in GERÇEKTEN atildiginin tek-transaction-güvenli kanıtı).
do $$
declare v_cmin_before text;
begin
  select cmin::text into v_cmin_before from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';
  perform set_config('pgtap.cmin_before_real', v_cmin_before, false);
end;
$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_daily_bulletin(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','id','61701000-0000-0000-0000-000000000001','classId','61301000-0000-0000-0000-000000000001','bulletinDate',((now() at time zone 'Europe/Istanbul')::date - 22)::text,'title','Yayimlanacak Bulten61 DEGISTI','content',jsonb_build_object()))$$,
  'save_daily_bulletin: yayimli bultende GERCEK degisiklik lives_ok'); -- 54
reset role;
select results_eq(
  $$select (cmin::text <> current_setting('pgtap.cmin_before_real')) from daily_bulletins where id = '61701000-0000-0000-0000-000000000001'$$,
  array[true],
  'save_daily_bulletin: gercek icerik degisimi sonrasi satir GERCEKTEN UPDATE edildi (cmin degisti — rozet cikar)'); -- 55

-- ════════════════════════════════════════════════════════════════════
-- E. delete_bulletin + cascade bekçisi.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: (56) teacher başka sınıf olumsuzu silindi.

-- Y5-4: admin okulun öbür kampüsündeki (L2) taslağı siler. 61701…002 #43'te
-- yayımlandığı için (yayımlı bülten silinemez) AYRI bir L2 taslak fikstürü
-- kurulur; fotosuz/notsuz — cascade bekçisini etkilemez.
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('61701000-0000-0000-0000-000000000010','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000002','aaaaaa61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 33,'draft','L2 Silme Testi61');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.delete_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000010');
reset role;
select ok(
  not exists(select 1 from daily_bulletins where id = '61701000-0000-0000-0000-000000000010')
  and exists(select 1 from audit_log where action like 'bulletin.%' and entity_id = '61701000-0000-0000-0000-000000000010'
               and actor_id = 'ffffff61-0000-0000-0000-000000000001'),
  'Y5-4 kampus: delete_bulletin adminL1-61 okulun obur kampusundeki (L2) taslagi siler (satir gitti + audit)'); -- 57

-- admin erişimindeki lokasyonda (L1) geçer — eşleşen POZİTİF (kontrolör
-- I-1 bulgusu — publish_bulletin'deki AYNI gerekçe: else/lokasyon dalının
-- kısıtlayıcı yönde bozuk olmadığının kanıtı). Taslak, fotosuz — silme
-- başarıyla tamamlanmalı.
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('61701000-0000-0000-0000-000000000009','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','bbbbbb61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 32,'draft','Admin Silme Testi61');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.delete_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000009')$$,
  'delete_bulletin: adminL1-61 erisimindeki lokasyonda (L1) basariyla siler (esleşen pozitif, I-1 kapanisi)'); -- 58
reset role;
select is_empty(
  $$select 1 from daily_bulletins where id = '61701000-0000-0000-0000-000000000009'$$,
  'delete_bulletin: adminL1-61 nin sildigi bulten satiri GITTI'); -- 59

-- published bülten silinmeye çalışılır → gecersiz_durum. Y5-3: çağıran ownerA61 (61 için de).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000001')$$,
  'P0001','gecersiz_durum','delete_bulletin: PUBLISHED bulten silinemez, gecersiz_durum'); -- 60
reset role;

-- Taslakta bulletin_photos satırı varken → foto_var.
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('61701000-0000-0000-0000-000000000003','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','bbbbbb61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 24,'draft','Fotolu Taslak61');
insert into bulletin_photos (organization_id, bulletin_id, storage_path, uploaded_by) values
  ('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000003','61101010-1010-1010-1010-101010101011/sinifa61-1/foto1.jpg','bbbbbb61-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000003')$$,
  'P0001','foto_var','delete_bulletin: taslakta bulletin_photos satiri varken foto_var'); -- 61
reset role;

-- Fotosuz taslak silinir → satır gitti + notes cascade (N>0 önce, 0 sonra).
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('61701000-0000-0000-0000-000000000004','61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001','bbbbbb61-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 25,'draft','Cascade Bekcisi Taslak61');
insert into bulletin_child_notes (organization_id, bulletin_id, child_id, note) values
  ('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000004','61401000-0000-0000-0000-000000000001','Cascade notu');

select results_eq(
  $$select count(*)::int from bulletin_child_notes where bulletin_id = '61701000-0000-0000-0000-000000000004'
     and organization_id in ('61101010-1010-1010-1010-101010101011','61101010-1010-1010-1010-101010101012')$$,
  array[1], 'delete_bulletin cascade bekcisi: silmeden ONCE bulletin_child_notes N=1'); -- 62

-- Silme ownerA61 ile (fikstür adımı). Y5-4b: (64) teacherA61 olumsuzu silindi.
do $$
begin
  perform set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
  perform public.delete_bulletin('61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000004');
end;
$$;
select is_empty(
  $$select 1 from daily_bulletins where id = '61701000-0000-0000-0000-000000000004'$$,
  'delete_bulletin: daily_bulletins satiri GITTI'); -- 65
select results_eq(
  $$select count(*)::int from bulletin_child_notes where bulletin_id = '61701000-0000-0000-0000-000000000004'
     and organization_id in ('61101010-1010-1010-1010-101010101011','61101010-1010-1010-1010-101010101012')$$,
  array[0], 'delete_bulletin cascade bekcisi: silme SONRASI bulletin_child_notes 0'); -- 66

-- ════════════════════════════════════════════════════════════════════
-- G. get_missing_photo_consents.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: (82) teacher başka sınıf olumsuzu silindi.

-- Y5-4: admin okulun öbür kampüsündeki (L2) sınıfın listesini alır (fikstür:
-- SinifA61_2'de rızasız tek çocuk, ChildOtherClass61).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_missing_photo_consents('61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000002')$$,
  array[1], 'Y5-4 kampus: get_missing_photo_consents adminL1-61 okulun obur kampusundeki (L2) sinif icin 1 cocuk dondurur'); -- 83
reset role;

-- Y5-4b: (84) parent olumsuzu silindi.

-- Ana senaryo (owner) — rızasız+on_leave listelenir, granted/left/deleted GİRMEZ.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select array_agg(x order by x) from public.get_missing_photo_consents('61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001') as t(x)$$,
  $$values (array['61401000-0000-0000-0000-000000000001'::uuid,'61401000-0000-0000-0000-000000000003'::uuid,'61401000-0000-0000-0000-000000000005'::uuid])$$,
  'get_missing_photo_consents: eksik-riza kumesi TAM eslesir (Main+ConsentMissing+OnLeave — on_leave DAHIL, left/deleted/granted GIRMEZ)'); -- 85
reset role;

-- Rıza verilince düşer.
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel) values
  ('61101010-1010-1010-1010-101010101011','child','61401000-0000-0000-0000-000000000003','photo','v1.0',true,'panel');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select array_agg(x order by x) from public.get_missing_photo_consents('61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000001') as t(x)$$,
  $$values (array['61401000-0000-0000-0000-000000000001'::uuid,'61401000-0000-0000-0000-000000000005'::uuid])$$,
  'get_missing_photo_consents: ConsentMissing61 e riza verilince kumeden DUSER'); -- 86
reset role;

-- Rıza tamsa boş küme döner (SinifA61_2 — konsent gerektiren çocuk yok, ama ChildOtherClass61 var, rızasız).
select results_eq(
  format($$select array_agg(x order by x) from public.get_missing_photo_consents('61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000002') as t(x)$$),
  $$values (array['61401000-0000-0000-0000-000000000002'::uuid])$$,
  'get_missing_photo_consents: SinifA61_2 icin ChildOtherClass61 rizasiz listelenir (dar amac dogrulamasi)'); -- 87
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel) values
  ('61101010-1010-1010-1010-101010101011','child','61401000-0000-0000-0000-000000000002','photo','v1.0',true,'panel');
select results_eq(
  $$select count(*)::int from public.get_missing_photo_consents('61101010-1010-1010-1010-101010101011','61301000-0000-0000-0000-000000000002')$$,
  array[0], 'get_missing_photo_consents: rizasi tamamlanan sinif icin BOS kume doner'); -- 88

-- ════════════════════════════════════════════════════════════════════
-- H. Foto RPC çifti (finalize/delete_bulletin_photo_row).
-- ════════════════════════════════════════════════════════════════════

-- NOT (pgTAP tek-transaction kısıtı — D bölümündeki cmin notu AYNEN
-- geçerli): now()/updated_at karşılaştırması bu tek-transaction dosyada
-- ASLA ilerlemez; satırın GERÇEKTEN UPDATE edildiği `cmin` (satır sürüm
-- numarası) değişimiyle kanıtlanır.
do $$
declare
  v_cmin_before text;
  v_cmin_after text;
  v_photo_id uuid;
begin
  select cmin::text into v_cmin_before from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';

  v_photo_id := public.finalize_bulletin_photo_row(
    '61101010-1010-1010-1010-101010101011','61701000-0000-0000-0000-000000000001',
    'bbbbbb61-0000-0000-0000-000000000001','61101010-1010-1010-1010-101010101011/sinifa61-1/finalize-test.jpg'
  );
  select cmin::text into v_cmin_after from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';

  perform set_config('pgtap.photo_id', v_photo_id::text, false);
  perform set_config('pgtap.finalize_updated_at_ok', (v_photo_id is not null and v_cmin_after <> v_cmin_before)::text, false);
end;
$$;
select ok(coalesce(current_setting('pgtap.finalize_updated_at_ok', true)::boolean, false),
  'finalize_bulletin_photo_row: satir olusur (uuid doner) VE bultenin satiri GERCEKTEN UPDATE edildi (cmin degisti — updated_at SICRAR)'); -- 89
select results_eq(
  format($$select count(*)::int from bulletin_photos where id = %L$$, current_setting('pgtap.photo_id')::uuid),
  array[1], 'finalize_bulletin_photo_row: bulletin_photos satiri VAR'); -- 90
select ok(
  (select diff = jsonb_build_object('bulletin_id', '61701000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id = '61101010-1010-1010-1010-101010101011'
     and action = 'bulletin.photo_uploaded' and entity_id = current_setting('pgtap.photo_id')::uuid),
  'finalize_bulletin_photo_row: audit_log bulletin.photo_uploaded diff YALNIZ bulletin_id tasir (storage_path SIZMAZ)'); -- 91

do $$
declare
  v_cmin_before text;
  v_cmin_after text;
  v_storage_path text;
begin
  select cmin::text into v_cmin_before from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';

  v_storage_path := public.delete_bulletin_photo_row(
    '61101010-1010-1010-1010-101010101011', current_setting('pgtap.photo_id')::uuid, 'bbbbbb61-0000-0000-0000-000000000001'
  );
  select cmin::text into v_cmin_after from daily_bulletins where id = '61701000-0000-0000-0000-000000000001';

  perform set_config('pgtap.delete_photo_ok',
    (v_storage_path = '61101010-1010-1010-1010-101010101011/sinifa61-1/finalize-test.jpg' and v_cmin_after <> v_cmin_before)::text, false);
end;
$$;
select ok(coalesce(current_setting('pgtap.delete_photo_ok', true)::boolean, false),
  'delete_bulletin_photo_row: storage_path DONDU VE bultenin satiri tekrar GERCEKTEN UPDATE edildi (cmin degisti)'); -- 92
select is_empty(
  format($$select 1 from bulletin_photos where id = %L$$, current_setting('pgtap.photo_id')::uuid),
  'delete_bulletin_photo_row: bulletin_photos satiri GITTI'); -- 93
select ok(
  (select diff = jsonb_build_object('bulletin_id', '61701000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id = '61101010-1010-1010-1010-101010101011'
     and action = 'bulletin.photo_deleted' and entity_id = current_setting('pgtap.photo_id')::uuid),
  'delete_bulletin_photo_row: audit_log bulletin.photo_deleted diff YALNIZ bulletin_id tasir'); -- 94

-- Var olmayan id → gecersiz_girdi.
select throws_ok(
  $$select public.delete_bulletin_photo_row('61101010-1010-1010-1010-101010101011','99999999-9999-9999-9999-999999999999','bbbbbb61-0000-0000-0000-000000000001')$$,
  'P0001','gecersiz_girdi','delete_bulletin_photo_row: var olmayan id gecersiz_girdi'); -- 95

-- ════════════════════════════════════════════════════════════════════
-- I. save_bulletin_settings.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: teacher (96) ve parent (97) olumsuzları silindi.

-- Eksik bayrak → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_bulletin_settings(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','bolumEtkinlikler',true,'bolumBeslenme',true,'bolumUyku',true,'bolumRuhHali',true,'bolumYarinNotlari',true))$$,
  'P0001','gecersiz_girdi','save_bulletin_settings: eksik bayrak (bolumFotograflar yok) gecersiz_girdi'); -- 98

-- owner geçer (satır upsert; ikinci çağrı aynı satırı günceller — sayım 1 kalır).
select lives_ok(
  $$select public.save_bulletin_settings(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','bolumEtkinlikler',true,'bolumBeslenme',true,'bolumUyku',true,'bolumRuhHali',true,'bolumYarinNotlari',true,'bolumFotograflar',false))$$,
  'save_bulletin_settings: owner ILK cagri lives_ok (upsert insert dali)'); -- 99
select results_eq(
  $$select count(*)::int from bulletin_settings where organization_id = '61101010-1010-1010-1010-101010101011'$$,
  array[1], 'save_bulletin_settings: satir sayisi 1 (ilk cagridan sonra)'); -- 100
select lives_ok(
  $$select public.save_bulletin_settings(jsonb_build_object('organizationId','61101010-1010-1010-1010-101010101011','bolumEtkinlikler',true,'bolumBeslenme',false,'bolumUyku',true,'bolumRuhHali',true,'bolumYarinNotlari',true,'bolumFotograflar',false))$$,
  'save_bulletin_settings: owner IKINCI cagri lives_ok (upsert update dali)'); -- 101
select results_eq(
  $$select count(*)::int from bulletin_settings where organization_id = '61101010-1010-1010-1010-101010101011'$$,
  array[1], 'save_bulletin_settings: IKINCI cagridan sonra da satir sayisi HALA 1 (upsert kaniti)'); -- 102
select ok(
  (select diff = jsonb_build_object('bolum_beslenme', false)
   from audit_log where organization_id = '61101010-1010-1010-1010-101010101011'
     and action = 'bulletin_settings.updated' and entity_id = '61101010-1010-1010-1010-101010101011'
   order by id desc limit 1),
  'save_bulletin_settings: IKINCI cagrida audit diff YALNIZ degisen bayragi (bolum_beslenme) tasir'); -- 103
reset role;

-- ════════════════════════════════════════════════════════════════════
-- J. ACL — anon negatifleri + finalize/delete authenticated'a KAPALI.
-- ════════════════════════════════════════════════════════════════════

select is(has_function_privilege('anon','public.save_daily_bulletin(jsonb)','execute'), false, 'ACL: anon save_daily_bulletin cagiramaz'); -- 104
select is(has_function_privilege('anon','public.publish_bulletin(uuid,uuid)','execute'), false, 'ACL: anon publish_bulletin cagiramaz'); -- 105
select is(has_function_privilege('anon','public.delete_bulletin(uuid,uuid)','execute'), false, 'ACL: anon delete_bulletin cagiramaz'); -- 106
select is(has_function_privilege('anon','public.get_missing_photo_consents(uuid,uuid)','execute'), false, 'ACL: anon get_missing_photo_consents cagiramaz'); -- 109
select is(has_function_privilege('anon','public.save_bulletin_settings(jsonb)','execute'), false, 'ACL: anon save_bulletin_settings cagiramaz'); -- 110
select is(has_function_privilege('anon','public.finalize_bulletin_photo_row(uuid,uuid,uuid,text)','execute'), false, 'ACL: anon finalize_bulletin_photo_row cagiramaz'); -- 111
select is(has_function_privilege('anon','public.delete_bulletin_photo_row(uuid,uuid,uuid)','execute'), false, 'ACL: anon delete_bulletin_photo_row cagiramaz'); -- 112

select is(has_function_privilege('authenticated','public.finalize_bulletin_photo_row(uuid,uuid,uuid,text)','execute'), false,
  'ACL: finalize_bulletin_photo_row authenticated a KAPALI (YALNIZ service_role)'); -- 113
select is(has_function_privilege('authenticated','public.delete_bulletin_photo_row(uuid,uuid,uuid)','execute'), false,
  'ACL: delete_bulletin_photo_row authenticated a KAPALI (YALNIZ service_role)'); -- 114
select is(has_function_privilege('service_role','public.finalize_bulletin_photo_row(uuid,uuid,uuid,text)','execute'), true,
  'ACL: finalize_bulletin_photo_row service_role e ACIK'); -- 115
select is(has_function_privilege('service_role','public.delete_bulletin_photo_row(uuid,uuid,uuid)','execute'), true,
  'ACL: delete_bulletin_photo_row service_role e ACIK'); -- 116

-- Diğer 5 RPC authenticated'a AÇIK (dar duruş — service_role EKLENMEDİ).
select is(has_function_privilege('authenticated','public.save_daily_bulletin(jsonb)','execute'), true, 'ACL: save_daily_bulletin authenticated a ACIK'); -- 117
select is(has_function_privilege('authenticated','public.publish_bulletin(uuid,uuid)','execute'), true, 'ACL: publish_bulletin authenticated a ACIK'); -- 118
select is(has_function_privilege('authenticated','public.delete_bulletin(uuid,uuid)','execute'), true, 'ACL: delete_bulletin authenticated a ACIK'); -- 119
select is(has_function_privilege('authenticated','public.get_missing_photo_consents(uuid,uuid)','execute'), true, 'ACL: get_missing_photo_consents authenticated a ACIK'); -- 122
select is(has_function_privilege('authenticated','public.save_bulletin_settings(jsonb)','execute'), true, 'ACL: save_bulletin_settings authenticated a ACIK'); -- 123

-- ════════════════════════════════════════════════════════════════════
-- K. Sigorta sayımı — RPC senaryolarından sonra (K4 gereği).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('61101010-1010-1010-1010-101010101011','61101010-1010-1010-1010-101010101012')$$,
  array[8], 'sigorta#1: RPC senaryolarindan sonra class_memberships satir sayisi HALA 8 (degismedi — bu fazin RPC leri uyelik satirina DOKUNMAZ)'); -- 124

-- ════════════════════════════════════════════════════════════════════
-- L. childNotes çoklu-kayıt eşleşme sigortası — save_daily_bulletin'in
--    tam-liste upsert'i `unnest(v_keep_child_ids)`/`unnest(v_keep_notes)`
--    İKİSİNİ AYNI SELECT hedef listesinde paralel sarar (Postgres çoklu-SRF
--    "lockstep" davranışı — CROSS JOIN DEĞİL). Tek-çocuklu senaryolar
--    (yukarıdaki B bölümü) bu eşleşmeyi kanıtlayamaz (1x1 eşleşme her
--    yorumda doğru sonuç verir) — İKİ FARKLI çocuğun notu TEK çağrıda
--    gönderilip, HER BİRİNİN KENDİ metniyle eşleştiği doğrulanır.
--    Y5-3: çağıran ownerA61 (öğretmen rol kapısında düşer).
-- ════════════════════════════════════════════════════════════════════
do $$
declare v_id uuid;
begin
  perform set_config('request.jwt.claims','{"sub":"aaaaaa61-0000-0000-0000-000000000001","role":"authenticated"}', true);
  v_id := public.save_daily_bulletin(jsonb_build_object(
    'organizationId','61101010-1010-1010-1010-101010101011',
    'classId','61301000-0000-0000-0000-000000000001',
    'bulletinDate',((now() at time zone 'Europe/Istanbul')::date - 28)::text,
    'title','Coklu Not Testi61',
    'childNotes', jsonb_build_array(
      jsonb_build_object('childId','61401000-0000-0000-0000-000000000001','note','Main icin not'),
      jsonb_build_object('childId','61401000-0000-0000-0000-000000000003','note','ConsentMissing icin not')
    )
  ));
  if v_id is null then
    raise exception 'coklu not testi: uuid donmedi';
  end if;
  perform set_config('pgtap.multi_note_bulletin_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.multi_note_bulletin_id', true) is not null,
  'save_daily_bulletin: IKI farkli cocugun notu TEK cagride basariyla yazilir (lives_ok)'); -- 125
select results_eq(
  format($$select count(*)::int from bulletin_child_notes where bulletin_id = %L$$, current_setting('pgtap.multi_note_bulletin_id')::uuid),
  array[2], 'coklu not testi: IKI satir olustu (parallel unnest CROSS JOIN URETMEDI)'); -- 126
select results_eq(
  format($$select note from bulletin_child_notes where bulletin_id = %L and child_id = '61401000-0000-0000-0000-000000000001'$$,
    current_setting('pgtap.multi_note_bulletin_id')::uuid),
  $$values ('Main icin not'::text)$$,
  'coklu not testi: ChildMain61 in notu DOGRU metinle eslesir (karisma yok)'); -- 127
select results_eq(
  format($$select note from bulletin_child_notes where bulletin_id = %L and child_id = '61401000-0000-0000-0000-000000000003'$$,
    current_setting('pgtap.multi_note_bulletin_id')::uuid),
  $$values ('ConsentMissing icin not'::text)$$,
  'coklu not testi: ChildConsentMissing61 in notu DOGRU metinle eslesir (karisma yok)'); -- 128

select * from finish();
rollback;
