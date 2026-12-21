-- Dalga 3 (sağlık & kayıt) Görev 15 — absence_notices + create_absence_notice
-- / resolve_absence_notice testleri. Kaynak: .superpowers/sdd/2026-08-05-
-- dalga-3-saglik-kayit/gorev-15-brief.md Adım 2 (assert listesi AYNEN) +
-- iskelet: 34_child_documents.sql (iki-org +
-- rol-daraltmalı RLS + "ayrı-policy-OR'lanır" kalıbı, FOR UPDATE durum-
-- makinesi akışı resolve_kvkk_request emsalinden).
--
-- Dosya numarası: `ls supabase/tests/database/` ile çakışma kontrolü — son
-- dosya 34_child_documents.sql idi, absence_notices YENİ bir tablo (devir
-- notu talimatı: yeni tablo → yeni dosya), 35 boş.

begin;
create extension if not exists pgtap with schema extensions;
-- Y4-3 (2026-11-18, 20261118110000_y4_mazeret_kvkk_kayit.sql): plan(49) →
-- plan(61). create_absence_notice'a yönetici (org.admin) dalı eklendi; dosya
-- sonundaki Y4-3 bölümü on iki iddia ekler. #25 (owner → yetkisiz) artık
-- geçerli değil (owner kayıt açabilir); aynı sırada "owner başka okulun
-- çocuğu → yetkisiz" iddiasına dönüştü.
-- Y5-2: plan(61) → plan(56). Veli dalı düştü: (19) ve (31)-(34) kalktı; (35)-(48)'in
-- dayandığı bekleyen talep doğrudan insert ile kurulur; (27)-(29) owner ile çağrılır.
-- Sondaki sıra numarası yorumları eski numarayı taşır.
-- Y5-3: plan(56) → plan(56). "öğretmen KENDİ sınıfının kaydını görür" (17) ve
-- "öğretmen başarıyla ONAYLAR" (39) olumsuza çevrildi; (37), (39)'un onay fikstürü
-- ve (47) owner çağrısı oldu (absence_notices_teacher_select düştü, role_can
-- 'absence.resolve' öğretmeni geçirmez); (40) resolved_by beklentisi owner.
-- Y5-4: plan(56) → plan(56). Kampüs–hesap eşlemesi düştü (yönetici okulun bütün
-- kampüslerini görür): (61) "admin atanmadığı kampüsün çocuğu için yetkisiz" →
-- "admin öbür kampüsteki çocuk için kayıt açar" olumlusu; çağrı ayrı fikstür
-- satırında, iddia oluşan satırı ölçer. Çocuk5 bu yüzden Kampus 2'deki bir sınıfa bağlandı.
-- Y5-4b: plan(56) → plan(48). Öğretmen A35, veli A35 ve muhasebe A35'in sekiz iddiası (17, 18, 26, 30, 35, 36, 39,
-- 57) üç üyelikle çıktı (rol dışı üyelik yalnız duman dosyasında).
-- Y7-5 (20261214100000_y7_mazeret_belge_yolu.sql): plan(48) → plan(51). Mazeret belgesi yolu kalktı: (29) çıktı;
-- dört yeni iddia girdi — (62)-(65) kolonun ve yedi parametreli eski imzanın yokluğunu, altı parametreli yeni
-- imzanın haklarını sınar; (58) anlam değiştirdi: yedi argümanlı eski çağrı 42883 ile reddedilir.
select plan(51);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A35: owner; çocuk1 S1'de, çocuk2 S2'de. Y5-4b: teacher ve parent
--   üyelikleri ile veli fikstürü çıktı; teacher-a35 ve parent-a35 hesapları
--   üyeliksiz kalır (yoklama recorded_by'ı, mazeret requested_by'ı).
-- Org B35: owner (izolasyon hedefi) — kendi sınıfı/çocuğu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa35-0000-0000-0000-000000000001','authenticated','authenticated','owner-a35@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb35-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a35@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc35-0000-0000-0000-000000000001','authenticated','authenticated','parent-a35@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd35-0000-0000-0000-000000000001','authenticated','authenticated','owner-b35@test.local', now());

insert into organizations (id, name, slug) values
  ('35101010-1010-1010-1010-101010101011','Okul A35','okul-a35-test'),
  ('35101010-1010-1010-1010-101010101012','Okul B35','okul-b35-test');

insert into organization_members (organization_id, user_id, role) values
  ('35101010-1010-1010-1010-101010101011','aaaaaa35-0000-0000-0000-000000000001','owner'),
  ('35101010-1010-1010-1010-101010101012','dddddd35-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('35201000-0000-0000-0000-000000000001','35101010-1010-1010-1010-101010101011','SinifA35-1','2026-2027'),
  ('35201000-0000-0000-0000-000000000002','35101010-1010-1010-1010-101010101011','SinifA35-2','2026-2027'),
  ('35201000-0000-0000-0000-000000000003','35101010-1010-1010-1010-101010101012','SinifB35-1','2026-2027');

-- çocuk4: FİX TURU 1 (inceleme) — class_id NULL (şube soft-delete edilmiş/
-- yıl-sonu arşivleme senaryosunun BİREBİR karşılığı, on_class_soft_delete()
-- trigger'ı — 20260730100000_children.sql:11-20). resolve_absence_notice'ın
-- 'sube_atanmadi' guard'ını (ham 23502 YERİNE) kanıtlamak için.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('35401000-0000-0000-0000-000000000001','35101010-1010-1010-1010-101010101011','35201000-0000-0000-0000-000000000001','Cocuk35','Bir','2023-01-01'),
  ('35401000-0000-0000-0000-000000000002','35101010-1010-1010-1010-101010101011','35201000-0000-0000-0000-000000000002','Cocuk35','Iki','2023-02-02'),
  ('35401000-0000-0000-0000-000000000003','35101010-1010-1010-1010-101010101012','35201000-0000-0000-0000-000000000003','Cocuk35','Uc','2023-03-03'),
  ('35401000-0000-0000-0000-000000000004','35101010-1010-1010-1010-101010101011',null,'Cocuk35','Dort','2023-04-04');

-- Fixture doğrudan-insert (superuser, RLS bypass) — yapı/RLS testleri için;
-- RPC üzerinden gelen GERÇEK kayıt aşağıda (RPC bölümü) ayrıca eklenir.
-- notice1: org A / çocuk1 (S1) / pending / requested_by=veli. notice2: org A /
-- çocuk2 (S2) / pending / requested_by=owner (personel eklemiş gibi kurgu —
-- gerçek akışta yalnız parent açabilir, burada YALNIZ RLS/rol-daraltma testi
-- için FK-geçerli bir requested_by). notice3: org B / çocuk3 / pending.
insert into absence_notices (id, organization_id, child_id, date_from, date_to, reason_type, description, status, requested_by) values
  ('35601000-0000-0000-0000-000000000001','35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',
   current_date, current_date, 'hastalik', 'Fixture 1', 'pending', 'cccccc35-0000-0000-0000-000000000001'),
  ('35601000-0000-0000-0000-000000000002','35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000002',
   current_date, current_date, 'aile', 'Fixture 2', 'pending', 'aaaaaa35-0000-0000-0000-000000000001'),
  ('35601000-0000-0000-0000-000000000003','35101010-1010-1010-1010-101010101012','35401000-0000-0000-0000-000000000003',
   current_date, current_date, 'seyahat', 'Fixture 3', 'pending', 'dddddd35-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- (1)-(11) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','absence_notices','absence_notices tablosu var');                                                    -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='absence_notices'),
  true, 'absence_notices RLS açık');                                                                                            -- 2
select has_column('public','absence_notices','organization_id','organization_id kolonu var');                                  -- 3
select has_column('public','absence_notices','child_id','child_id kolonu var');                                                -- 4
select has_column('public','absence_notices','date_from','date_from kolonu var');                                              -- 5
select has_column('public','absence_notices','date_to','date_to kolonu var');                                                  -- 6
select has_column('public','absence_notices','reason_type','reason_type kolonu var');                                          -- 7
select has_column('public','absence_notices','status','status kolonu var');                                                    -- 8
select has_column('public','absence_notices','requested_by','requested_by kolonu var');                                        -- 9
select has_column('public','absence_notices','resolved_by','resolved_by kolonu var');                                          -- 10
select has_column('public','absence_notices','resolution_note','resolution_note kolonu var');                                  -- 11

-- ════════════════════════════════════════════════════════════════════
-- (12)-(14) CHECK kısıtları — RPC girdi kapısının SQL-seviyesi aynası
-- (savunma derinliği).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, requested_by)
    values ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',current_date,current_date,'gecersiz-tur','cccccc35-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: geçersiz reason_type (4-slug dışı) reddedilir');                                                       -- 12
select throws_ok(
  $$insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, status, requested_by)
    values ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',current_date,current_date,'hastalik','beklemede','cccccc35-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: geçersiz status (pending|approved|rejected dışı) reddedilir');                                         -- 13
select throws_ok(
  $$insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, requested_by)
    values ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',current_date+1,current_date,'hastalik','cccccc35-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: date_to < date_from reddedilir');                                                                      -- 14

-- ════════════════════════════════════════════════════════════════════
-- (15)-(16) RLS SELECT — owner A35: org-A35'ün İKİ kaydını da görür,
-- org-B35'i GÖRMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from absence_notices where organization_id='35101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A35''ün İKİ mazeret kaydını da görür');                                                             -- 15
select results_eq(
  $$select count(*)::int from absence_notices where organization_id='35101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A35, org-B35''in kaydını GÖRMEZ');                                                                  -- 16
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (17)-(18) Y5-4b: öğretmen görünürlük bloğu rol dışı üyelikle birlikte çıktı.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (19) Y5-2: "veli YALNIZ çocuk1'in mazeret kaydını görür" iddiası
-- absence_notices_guardian_select ve current_guardian_child_ids() ile birlikte kalktı.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (20)-(21) RLS SELECT — owner B35 (simetri): yalnız kendi org'unun kaydını
-- görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from absence_notices where organization_id='35101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B35 kendi org''unun mazeret kaydını görür (simetri)');                                                  -- 20
select results_eq(
  $$select count(*)::int from absence_notices where organization_id='35101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B35 org-A35''ün kayıtlarını GÖRMEZ (çapraz-kiracı izolasyon)');                                         -- 21
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (22)-(24) Değişmezlik: yazma yolu yalnız RPC'ler — owner bile client'tan
-- DOĞRUDAN insert/update/delete yapamaz (yalnız `grant select` verildi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, requested_by)
    values ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',current_date,current_date,'hastalik','aaaaaa35-0000-0000-0000-000000000001')$$,
  '42501', 'permission denied for table absence_notices',
  'değişmezlik: owner bile absence_notices''e doğrudan INSERT edemez (grant seviyesinde)');                                     -- 22
select throws_ok(
  $$update absence_notices set status = 'approved' where id = '35601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table absence_notices',
  'değişmezlik: owner bile absence_notices''i doğrudan UPDATE edemez (grant seviyesinde)');                                     -- 23
select throws_ok(
  $$delete from absence_notices where id = '35601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table absence_notices',
  'değişmezlik: owner bile absence_notices''ten doğrudan DELETE edemez (grant seviyesinde)');                                   -- 24
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC: create_absence_notice / resolve_absence_notice — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- (25) Y4-3: owner artık kayıt açabilir (yönetici dalı); başka okulun
-- çocuğu (çocuk3, org B35) için p_org = A35 ile çağrı org-korelasyon
-- kapısında yetkisiz düşer.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_absence_notice('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000003',current_date+1,current_date+1,'hastalik','')$$,
  'P0001', 'yetkisiz',
  'RPC create_absence_notice: owner başka okulun çocuğu için yetkisiz düşer');                                                  -- 25
reset role;

-- (26) Y5-4b: "teacher rol kapısında yetkisiz" iddiası rol dışı üyelikle birlikte çıktı.

-- (27) KAPI 3 (girdi): 31-günlük aralık (current_date+10..+40, diff=30) →
-- gecersiz_girdi. Y5-2: rol kapısını yalnız yönetici geçtiği için (27)-(29)
-- girdi iddiaları veli yerine owner ile çağrılır (girdi kapısı aynı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_absence_notice('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',current_date+10,current_date+40,'hastalik','')$$,
  'P0001', 'gecersiz_girdi',
  'RPC create_absence_notice: 31-günlük aralık gecersiz_girdi ile reddedilir');                                                 -- 27

-- (28) KAPI 3 (girdi): geçersiz reason_type → gecersiz_girdi.
select throws_ok(
  $$select public.create_absence_notice('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',current_date+1,current_date+1,'gecersiz-tur','')$$,
  'P0001', 'gecersiz_girdi',
  'RPC create_absence_notice: geçersiz reason_type gecersiz_girdi ile reddedilir');                                             -- 28

-- (29) Y7-5: "document_path başka çocuğun klasörüne işaret ederse gecersiz_girdi" iddiası belge yolu
-- parametresiyle birlikte kalktı.
reset role;

-- (30) Y5-4b: "veli BAŞKA ÇOCUK için yetkisiz" iddiası rol dışı üyelikle birlikte çıktı.

-- (31)-(34) Y5-2: create_absence_notice'ın veli dalı düştü — "veli çocuk1 için
-- mazeret açar; uuid döner / alanlar doğru / audit yazıldı / audit diff dar"
-- iddiaları kalktı (yönetici dalı (50)-(54)'te aynı alanları ve audit diff'ini
-- sınar). resolve_absence_notice iddialarının (35)-(48) dayandığı bekleyen talep
-- aynı alanlarla DOĞRUDAN eklenir (postgres; RLS atlanır).
insert into absence_notices (id, organization_id, child_id, date_from, date_to, reason_type, description, status, requested_by) values
  ('35601000-0000-0000-0000-000000000005','35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',
   current_date+5, current_date+7, 'hastalik', 'Elif''in doktor kontrolu var.', 'pending', 'cccccc35-0000-0000-0000-000000000001');
select set_config('pgtap.notice_id', '35601000-0000-0000-0000-000000000005', false);

-- ════════════════════════════════════════════════════════════════════
-- resolve_absence_notice — attendance fixture: çocuk1 için date+6 ('present',
-- ELLE onaylanmış — DOKUNULMAMALI) + date+7 ('absent' — 'excused'e dönmeli).
-- date+5 hiç kayıt YOK (taze insert olacak).
-- ════════════════════════════════════════════════════════════════════
insert into attendance (organization_id, child_id, class_id, date, status, note, recorded_by) values
  ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001','35201000-0000-0000-0000-000000000001',
   current_date+6, 'present', 'Kameradan onaylandi', 'bbbbbb35-0000-0000-0000-000000000001'),
  ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001','35201000-0000-0000-0000-000000000001',
   current_date+7, 'absent', null, 'bbbbbb35-0000-0000-0000-000000000001');

-- (35)-(36) Y5-4b: veli (35) ve öğretmen (36) resolve reddi iddiaları rol dışı
-- üyelikle birlikte çıktı.
set local role authenticated;

-- (37) REDDE not zorunlu: p_approve=false + p_note=null → gecersiz_girdi.
-- Y5-3 (20261209100000): role_can 'absence.resolve' öğretmeni geçirmez; (37), (39)'un
-- onayı ve (47) owner çağrısıdır (F12 d; beklenen hatalar aynı).
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.resolve_absence_notice('35101010-1010-1010-1010-101010101011',%L,false,null)$$,
    current_setting('pgtap.notice_id')::uuid),
  'P0001', 'gecersiz_girdi',
  'RPC resolve_absence_notice: REDDE (p_approve=false) not olmadan gecersiz_girdi ile reddedilir');                             -- 37

-- (38) başarısız redde SONRASI: talep hâlâ 'pending' (FOR UPDATE kilidi +
-- exception savepoint'e geri sarar, hiçbir yan etki KALICI olmaz).
select results_eq(
  format($$select status from absence_notices where id = %L$$, current_setting('pgtap.notice_id')::uuid),
  $$values ('pending'::text)$$,
  'resolve_absence_notice: başarısız redde SONRASI talep hâlâ pending');                                                        -- 38

-- (39) Onay (not opsiyonel — 'Belge ekte.' notu ile) owner çağrısıyla yapılır
-- (F12 d). Y5-4b: öğretmenin "onaylayamaz" iddiası (39) rol dışı üyelikle birlikte çıktı.
do $$
begin
  perform public.resolve_absence_notice(
    '35101010-1010-1010-1010-101010101011',
    current_setting('pgtap.notice_id')::uuid,
    true, 'Belge ekte.'
  );
end;
$$;
reset role;

-- (40) absence_notices satırı: status=approved + resolved_by/resolved_at
-- dolduruldu. Y5-3: onaylayan owner olduğu için resolved_by owner'dır (önceden öğretmen).
select results_eq(
  format($$select status, resolved_by, (resolved_at is not null) from absence_notices where id = %L$$,
    current_setting('pgtap.notice_id')::uuid),
  $$values ('approved'::text, 'aaaaaa35-0000-0000-0000-000000000001'::uuid, true)$$,
  'resolve_absence_notice: durum approved + resolved_by/resolved_at dolduruldu');                                               -- 40

-- (41) resolution_note HEM verilen notu HEM present-gün çakışma uyarısını
-- taşır (çakışan present günler resolution_note'a eklenir — brief AYNEN).
select ok(
  (select resolution_note like '%Belge ekte.%' and resolution_note like '%Zaten mevcut%'
   from absence_notices where id = current_setting('pgtap.notice_id')::uuid),
  'resolve_absence_notice: resolution_note hem verilen notu hem present-gün uyarısını taşır');                                  -- 41

-- (42) attendance SATIR SAYISI: çocuk1 için date+5..date+7 arası TAM 3 satır
-- (mükerrer satır OLUŞMADI).
select results_eq(
  $$select count(*)::int from attendance
      where child_id='35401000-0000-0000-0000-000000000001' and date between current_date+5 and current_date+7$$,
  array[3], 'resolve_absence_notice: attendance''ta aralık için TAM 3 satır (mükerrer yok)');                                   -- 42

-- (43) date+5: kayıtsız gündü → 'excused' olarak YENİ eklendi, not 'Mazeret
-- onayı:' önekini taşır.
select ok(
  (select status = 'excused' and note like 'Mazeret onayı:%'
   from attendance where child_id='35401000-0000-0000-0000-000000000001' and date = current_date+5),
  'resolve_absence_notice: date+5 (kayıtsız gün) excused olarak eklendi');                                                      -- 43

-- (44) date+6: ELLE 'present' işaretliydi → DOKUNULMADI (status+not AYNI
-- kaldı).
select results_eq(
  $$select status, note from attendance
      where child_id='35401000-0000-0000-0000-000000000001' and date = current_date+6$$,
  $$values ('present'::text, 'Kameradan onaylandi'::text)$$,
  'resolve_absence_notice: date+6 (present) DOKUNULMADI (status+not değişmedi)');                                               -- 44

-- (45) date+7: 'absent' idi → 'excused'e DÖNDÜ (mazeret onayı yazdı).
select ok(
  (select status = 'excused' and note like 'Mazeret onayı:%'
   from attendance where child_id='35401000-0000-0000-0000-000000000001' and date = current_date+7),
  'resolve_absence_notice: date+7 (absent idi) excused''e döndü');                                                              -- 45

-- (46) audit_log satırı yazıldı (action=absence_notice.resolved, status=
-- approved).
select results_eq(
  format($$select count(*)::int from audit_log where organization_id='35101010-1010-1010-1010-101010101011'
      and action='absence_notice.resolved' and entity_id=%L and diff->>'status'='approved'$$,
    current_setting('pgtap.notice_id')::uuid),
  array[1], 'resolve_absence_notice: audit_log''a absence_notice.resolved (status=approved) satırı YAZILDI');                   -- 46

-- (47) durum-makinesi: ÇÖZÜLMÜŞ talep tekrar resolve edilirse gecersiz_durum
-- (resolve_kvkk_request İLE AYNI ilke). Y5-3: owner çağırır (öğretmen rol kapısında düşer).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.resolve_absence_notice('35101010-1010-1010-1010-101010101011',%L,true,null)$$,
    current_setting('pgtap.notice_id')::uuid),
  'P0001', 'gecersiz_durum',
  'RPC resolve_absence_notice: zaten ÇÖZÜLMÜŞ talep tekrar resolve edilemez (gecersiz_durum)');                                 -- 47
reset role;

-- (48) org-B izolasyon: owner B35, KENDİ org'unu vererek org-A35'in talebini
-- resolve etmeye çalışır → FOR UPDATE sorgusu organization_id'ye göre
-- filtrelendiğinden satır BULUNAMAZ → gecersiz_girdi (çapraz-kiracı sızıntı
-- yok — 400, "böyle bir kayıt yok" ile "yetkisiz" bilgi sızdırmadan aynı yola
-- düşer).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.resolve_absence_notice('35101010-1010-1010-1010-101010101012',%L,true,null)$$,
    current_setting('pgtap.notice_id')::uuid),
  'P0001', 'gecersiz_girdi',
  'RPC resolve_absence_notice: owner B35, org-A35''in talebini KENDİ org''uyla resolve edemez (çapraz-kiracı izolasyon)');       -- 48
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (49) FİX TURU 1 (inceleme — Important): çocuk4'ün class_id'si NULL (sınıf
-- soft-delete edilmiş/yıl-sonu arşivleme senaryosu) — pending bir mazeret
-- talebi fixture olarak eklenir (bu insert kasıtlı olarak SONRA yapılır: daha
-- ÖNCEKİ RLS/sayım testlerini [15/16/20/21] BOZMAMASI için — o testler bu
-- satır eklenmeden ÖNCE zaten çalıştı).
-- ════════════════════════════════════════════════════════════════════
insert into absence_notices (id, organization_id, child_id, date_from, date_to, reason_type, description, status, requested_by) values
  ('35601000-0000-0000-0000-000000000004','35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000004',
   current_date, current_date, 'diger', 'Fixture 4 (sinifsiz cocuk)', 'pending', 'aaaaaa35-0000-0000-0000-000000000001');

-- owner (teacher-özel daraltmadan MUAF) çocuk4'ün talebini onaylamaya
-- çalışır — DÜZELTME ÖNCESİ ham 23502 (not_null_violation) fırlatırdı;
-- DÜZELTME SONRASI kapalı hata sözlüğündeki 'sube_atanmadi' ile TEMİZ
-- reddedilir.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_absence_notice('35101010-1010-1010-1010-101010101011','35601000-0000-0000-0000-000000000004',true,null)$$,
  'P0001', 'sube_atanmadi',
  'RPC resolve_absence_notice: sınıfsız çocuğun onayı ham 23502 DEĞİL, kapalı sözlükteki sube_atanmadi ile reddedilir');         -- 49
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (50)-(61) Y4-3 F1 — create_absence_notice yönetici dalı
-- (20261118110000_y4_mazeret_kvkk_kayit.sql). Yönetici (org.admin: owner /
-- admin) velilik bağı aranmadan kayıt açar; kayıt AYNI işlemde
-- resolve_absence_notice ile onaylanır (status = approved, yoklama excused,
-- present gün değişmez). Başka okulun
-- çocuğu (#25) yetkisiz (Y5-4: öbür kampüsteki çocuk için admin kayıt açar); sınıfsız çocuk sube_atanmadi
-- (hiçbir satır kalmaz); yöneticinin belge yolu gecersiz_girdi. Veli dalı
-- (#27-#34) aynen (Y5-2: veli dalı düştü; #31-#34 kalktı, #27-#29 owner ile).
-- Tarihler İstanbul gününe göre: (now() at time zone 'Europe/Istanbul')::date
-- + 10 … + 20 (veli bölümünün current_date+5..+7 aralığıyla çakışmaz).
-- Ek fikstür (yalnız bu bölüm; önceki iddiaların hepsi koştuktan SONRA):
-- admin eeeeee35 (org A35; Y5-4b: muhasebe fikstürü ve iddiası (57) çıktı), ikinci kampüs + o kampüste
-- bir sınıf ve o sınıfta çocuk5 (Y5-4; önce sınıfsızdı), çocuk1 için
-- İstanbul+11 gününde elle "present" yoklama.
-- ════════════════════════════════════════════════════════════════════
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','eeeeee35-0000-0000-0000-000000000001','authenticated','authenticated','admin-a35@test.local', now());

insert into organization_members (organization_id, user_id, role) values
  ('35101010-1010-1010-1010-101010101011','eeeeee35-0000-0000-0000-000000000001','admin');

-- Y5-4: kampüs–hesap eşlemesi düştü; admin okulun bütün kampüslerini görür.
insert into locations (id, organization_id, name, is_active) values
  ('35701000-0000-0000-0000-000000000002','35101010-1010-1010-1010-101010101011','A35 Kampus 2', true);

insert into classes (id, organization_id, location_id, name, academic_year) values
  ('35201000-0000-0000-0000-000000000004','35101010-1010-1010-1010-101010101011','35701000-0000-0000-0000-000000000002','SinifA35-K2','2026-2027');

insert into children (id, organization_id, location_id, class_id, first_name, last_name, birth_date) values
  ('35401000-0000-0000-0000-000000000005','35101010-1010-1010-1010-101010101011','35701000-0000-0000-0000-000000000002','35201000-0000-0000-0000-000000000004','Cocuk35','Bes','2023-05-05');

insert into attendance (organization_id, child_id, class_id, date, status, note, recorded_by) values
  ('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001','35201000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date + 11, 'present', 'Elle geldi Y4-3', 'bbbbbb35-0000-0000-0000-000000000001');

-- (50) owner, çocuk1 için (velisi DEĞİL) İstanbul+10..+12 kaydı açar.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select set_config('pgtap.yonetici_notice', public.create_absence_notice(
      '35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',
      (now() at time zone 'Europe/Istanbul')::date + 10, (now() at time zone 'Europe/Istanbul')::date + 12,
      'hastalik', 'Yonetici kaydi')::text, false)$$,
  'Y4-3 create_absence_notice: owner velilik bağı aranmadan kayıt açar (lives_ok)');                                           -- 50
reset role;

-- (51) satır tek adımda onaylı: status approved, requested_by = resolved_by = owner.
select results_eq(
  format($$select status, requested_by, resolved_by, (resolved_at is not null) from absence_notices where id = %L$$,
    nullif(current_setting('pgtap.yonetici_notice', true), '')),
  $$values ('approved'::text, 'aaaaaa35-0000-0000-0000-000000000001'::uuid, 'aaaaaa35-0000-0000-0000-000000000001'::uuid, true)$$,
  'Y4-3 create_absence_notice: yönetici kaydı tek adımda approved (requested_by = resolved_by = owner)');                      -- 51

-- (52) yoklama: +10 ve +12 excused, +11 (elle present) present kaldı.
select results_eq(
  $$select (date - (now() at time zone 'Europe/Istanbul')::date)::int, status from attendance
     where child_id = '35401000-0000-0000-0000-000000000001'
       and date between (now() at time zone 'Europe/Istanbul')::date + 10 and (now() at time zone 'Europe/Istanbul')::date + 12
     order by date$$,
  $$values (10, 'excused'::text), (11, 'present'::text), (12, 'excused'::text)$$,
  'Y4-3 create_absence_notice: yönetici kaydının günleri excused, present gün present kaldı');                                  -- 52

-- (53) present gün DOKUNULMADI (not ve kaydeden aynı).
select results_eq(
  $$select note, recorded_by from attendance
     where child_id = '35401000-0000-0000-0000-000000000001' and date = (now() at time zone 'Europe/Istanbul')::date + 11$$,
  $$values ('Elle geldi Y4-3'::text, 'bbbbbb35-0000-0000-0000-000000000001'::uuid)$$,
  'Y4-3 create_absence_notice: present günün notu ve kaydedeni değişmedi');                                                     -- 53

-- (54) audit: absence_notice.created (diff aynen) + absence_notice.resolved (approved).
select ok(
  coalesce(
    (select count(*) = 1 from audit_log
      where organization_id = '35101010-1010-1010-1010-101010101011'
        and action = 'absence_notice.created'
        and entity_id = nullif(current_setting('pgtap.yonetici_notice', true), '')::uuid
        and actor_id = 'aaaaaa35-0000-0000-0000-000000000001'
        and diff = jsonb_build_object(
          'child_id', '35401000-0000-0000-0000-000000000001',
          'reason_type', 'hastalik',
          'date_from', (now() at time zone 'Europe/Istanbul')::date + 10,
          'date_to', (now() at time zone 'Europe/Istanbul')::date + 12))
    and
    (select count(*) = 1 from audit_log
      where organization_id = '35101010-1010-1010-1010-101010101011'
        and action = 'absence_notice.resolved'
        and entity_id = nullif(current_setting('pgtap.yonetici_notice', true), '')::uuid
        and diff->>'status' = 'approved'),
    false),
  'Y4-3 create_absence_notice: audit created (diff aynen) + resolved (approved) yazıldı');                                      -- 54

-- (55) admin (varsayılan kampüs), çocuk2 için İstanbul+10 kaydı açar.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select set_config('pgtap.admin_notice', public.create_absence_notice(
      '35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000002',
      (now() at time zone 'Europe/Istanbul')::date + 10, (now() at time zone 'Europe/Istanbul')::date + 10,
      'aile', '')::text, false)$$,
  'Y4-3 create_absence_notice: admin kayıt açar (lives_ok)');                                                                   -- 55
reset role;

-- (56) admin kaydı approved + çocuk2'nin o günü excused.
select ok(
  coalesce(
    (select status = 'approved' and resolved_by = 'eeeeee35-0000-0000-0000-000000000001'
       from absence_notices where id = nullif(current_setting('pgtap.admin_notice', true), '')::uuid)
    and exists (
      select 1 from attendance
       where child_id = '35401000-0000-0000-0000-000000000002'
         and date = (now() at time zone 'Europe/Istanbul')::date + 10 and status = 'excused'),
    false),
  'Y4-3 create_absence_notice: admin kaydı approved ve yoklama excused');                                                       -- 56

-- (57) Y5-4b: "muhasebe yetkisiz düşer" iddiası rol dışı üyelikle birlikte çıktı.

-- (58) Y7-5: yedi parametreli eski imza kalktı. Yönetici eski biçimde (yedinci argüman belge yolu)
-- çağırırsa işlev bulunamaz: 42883. İleti metni sürüme bağlı olduğu için yalnız SQLSTATE eşleşir.
-- (Önce: "yönetici kaydında belge yolu gecersiz_girdi".)
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_absence_notice('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000001',
      (now() at time zone 'Europe/Istanbul')::date + 15, (now() at time zone 'Europe/Istanbul')::date + 15, 'hastalik', '',
      '35101010-1010-1010-1010-101010101011/absence-notices/35401000-0000-0000-0000-000000000001/rapor.pdf')$$,
  '42883', null,
  'Y7-5 create_absence_notice: yedi argümanlı eski çağrı artık yok (42883)');                                                    -- 58

-- (59) sınıfsız çocuk4 → resolve_absence_notice'tan sube_atanmadi yukarı fırlar.
select throws_ok(
  $$select public.create_absence_notice('35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000004',
      (now() at time zone 'Europe/Istanbul')::date + 20, (now() at time zone 'Europe/Istanbul')::date + 20, 'diger', '')$$,
  'P0001', 'sube_atanmadi',
  'Y4-3 create_absence_notice: sınıfsız çocukta sube_atanmadi');                                                                -- 59
reset role;

-- (60) sube_atanmadi sonrası hiçbir satır kalmadı (ne mazeret ne audit).
select is(
  (select count(*)::int from absence_notices
    where child_id = '35401000-0000-0000-0000-000000000004'
      and date_from = (now() at time zone 'Europe/Istanbul')::date + 20)
  + (select count(*)::int from audit_log
      where organization_id = '35101010-1010-1010-1010-101010101011'
        and action = 'absence_notice.created'
        and diff->>'child_id' = '35401000-0000-0000-0000-000000000004'),
  0,
  'Y4-3 create_absence_notice: sube_atanmadi sonrası mazeret ve audit satırı kalmadı');                                        -- 60

-- (61) Y5-4: admin, öbür kampüsteki (Kampus 2) çocuk5 için kayıt açar. Çağrı
-- fikstür satırında (hata verirse dosya kesilir); iddia oluşan satırı ölçer.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee35-0000-0000-0000-000000000001","role":"authenticated"}', true);
select set_config('pgtap.admin_k2_notice', public.create_absence_notice(
    '35101010-1010-1010-1010-101010101011','35401000-0000-0000-0000-000000000005',
    (now() at time zone 'Europe/Istanbul')::date + 10, (now() at time zone 'Europe/Istanbul')::date + 10, 'hastalik', '')::text, false);
reset role;
select results_eq(
  format($$select child_id, status, resolved_by from absence_notices where id = %L$$,
    nullif(current_setting('pgtap.admin_k2_notice', true), '')),
  $$values ('35401000-0000-0000-0000-000000000005'::uuid, 'approved'::text, 'eeeeee35-0000-0000-0000-000000000001'::uuid)$$,
  'Y5-4 create_absence_notice: admin öbür kampüsteki çocuk için kayıt açar (approved, resolved_by = admin)');                    -- 61

-- ════════════════════════════════════════════════════════════════════
-- (62)-(65) Y7-5 — mazeret belgesi yolu kalktı (20261214100000_y7_mazeret_belge_yolu.sql):
-- kolon yok, yedi parametreli eski imza yok; altı parametreli yeni imzada authenticated
-- yalnız EXECUTE taşır, anon hiçbir hak taşımaz (G40 üçlü revoke).
-- ════════════════════════════════════════════════════════════════════
select hasnt_column('public','absence_notices','document_path',
  'Y7-5: absence_notices.document_path kolonu yok');                                                                            -- 62
select hasnt_function('public','create_absence_notice', array['uuid','uuid','date','date','text','text','text'],
  'Y7-5: create_absence_notice yedi parametreli eski imza yok');                                                                -- 63
select function_privs_are('public','create_absence_notice', array['uuid','uuid','date','date','text','text'],
  'authenticated', array['EXECUTE'],
  'Y7-5: create_absence_notice altı parametreli imzada authenticated yalnız EXECUTE');                                          -- 64
select function_privs_are('public','create_absence_notice', array['uuid','uuid','date','date','text','text'],
  'anon', array[]::text[],
  'Y7-5: create_absence_notice altı parametreli imzada anon yetkisiz');                                                         -- 65

select * from finish();
rollback;
