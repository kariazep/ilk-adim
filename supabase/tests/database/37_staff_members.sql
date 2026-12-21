-- Dalga 4 (operasyon) Görev 1 — staff_members yapı/CHECK/RLS testleri.
-- Kaynak: .superpowers/sdd/2026-08-06-dalga-4-operasyon/gorev-1-brief.md
-- (Görev 1 Adım 4, assert listesi AYNEN: "yapı/CHECK'ler; owner görür /
-- teacher görür / VELİ (gerçek guardian fixture) 0 satır; org-B izolasyon;
-- direkt INSERT/UPDATE/DELETE 42501"; teacher ve VELİ iddiaları Y5-4b'de
-- rol dışı üyeliklerle kalktı). İskelet: 36_child_contacts.sql (org/
-- üye/çocuk/guardian fixture + `set local role authenticated` + `request.
-- jwt.claims` deseni).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/37_staff_members.sql"
-- (son dosya 36_child_contacts.sql idi).
--
-- Görev 2 EKİ (plan 22→49) — save_staff_member/archive_staff_member RPC
-- testleri. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-operasyon/
-- gorev-2-brief.md (Görev 2 Adım 4, assert listesi AYNEN). Aynı ekin
-- import_teachers_to_staff bölümü Y4-7'de kalktı; o bölümden kalan fikstür
-- seed.sql'in GERÇEK demo org'una (90000000-9999-...) yazar ve bu dosyanın
-- BEGIN/ROLLBACK transaction'ıyla geri alınır (seed KALICI DEĞİŞMEZ).
--
-- Y4-7 (20261123100000_y4_sinif_ogretmen_personel.sql, F5):
-- import_teachers_to_staff DÜŞTÜ — onu ölçen sekiz iddia (eski 42–49) çıktı;
-- yokluğunu 146_y4_sinif_ogretmen_personel.sql ölçer. O bölümün fikstürü
-- (yeni öğretmen hesabı, demo org üyeliği, iki sınıf ataması) AYNEN durur.
--
-- Y5-3b (20261210100000_y5_hesap_bagi_kolonlari.sql): staff_members.user_id,
-- class_teachers.user_id ve staff_members_kendi_select düştü; save_staff_member
-- profildeki userId anahtarını artık OKUMAZ. Personel fikstüründen user_id çıktı;
-- demo org'daki iki hesap-tabanlı sınıf ataması fikstürü çıktı (hiçbir iddia o
-- satırlara bakmıyordu); (10) yokluk iddiasına, (16) "hiçbir kaydı GÖREMEZ"e,
-- (34) ve (42) "anahtar yok sayılır, kayıt oluşur"a çevrildi; (24) alan listesinden
-- user_id çıktı; öbür çağrıların yükünden boş userId anahtarı çıktı.

begin;
create extension if not exists pgtap with schema extensions;
select plan(38); -- 50 → 42: import_teachers_to_staff'ı ölçen 8 iddia (eski 42–49) düşen işlevle çıktı · Y5-3: 42→42 — "öğretmen ÜÇ personel kaydını görür" (16) "öbürlerini GÖREMEZ, yalnız kendi köprülü kaydı" oldu (staff_members_teacher_select düştü) · Y5-3b: 42→42 — (10) hasnt_column, (16) 0 satır, (34) ve (42) lives yolu (userId yok sayılır) · Y5-4b: 42→38 — öğretmen A37 ve veli A37'nin dört iddiası (16, 17, 26, 40) üç üyelikle çıktı (demo org'daki öğretmen üyeliği dahil; rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A37: owner. Y5-4b: teacher ve parent üyelikleri ile veli fikstürü
--   (çocuk / guardian / child_guardians) çıktı; parent-a37 hesabı üyeliksiz
--   kalır ((42)'nin userId verisi).
-- Org B37: owner (izolasyon hedefi) — kendi personeli.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa37-0000-0000-0000-000000000001','authenticated','authenticated','owner-a37@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc37-0000-0000-0000-000000000001','authenticated','authenticated','parent-a37@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd37-0000-0000-0000-000000000001','authenticated','authenticated','owner-b37@test.local', now());

insert into organizations (id, name, slug) values
  ('37101010-1010-1010-1010-101010101011','Okul A37','okul-a37-test'),
  ('37101010-1010-1010-1010-101010101012','Okul B37','okul-b37-test');

insert into organization_members (organization_id, user_id, role) values
  ('37101010-1010-1010-1010-101010101011','aaaaaa37-0000-0000-0000-000000000001','owner'),
  ('37101010-1010-1010-1010-101010101012','dddddd37-0000-0000-0000-000000000001','owner');

-- staff_members fixture — doğrudan-insert (superuser, RLS bypass): org A'da
-- ÜÇ personel (bir öğretmen, bir aşçı, bir pasif servis), org B'de BİR personel
-- (izolasyon hedefi). Y5-3b: öğretmeni teacher-a37 hesabına bağlayan user_id çıktı.
insert into staff_members (id, organization_id, name, role, phone, default_shift, active) values
  ('37601000-0000-0000-0000-000000000001','37101010-1010-1010-1010-101010101011','Ogretmen37 Bir','ogretmen','05553700011','sabah',true),
  ('37601000-0000-0000-0000-000000000002','37101010-1010-1010-1010-101010101011','Asci37 Iki','asci',null,'tam-gun',true),
  ('37601000-0000-0000-0000-000000000003','37101010-1010-1010-1010-101010101011','Servis37 Uc','servis','05553700033','sabah',false),
  ('37601000-0000-0000-0000-000000000004','37101010-1010-1010-1010-101010101012','Idari37 Dort','idari',null,'ogle',true)
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- (1)-(11) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','staff_members','staff_members tablosu var');                                                          -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='staff_members'),
  true, 'staff_members RLS açık');                                                                                                -- 2
select has_column('public','staff_members','organization_id','organization_id kolonu var');                                      -- 3
select has_column('public','staff_members','name','name kolonu var');                                                            -- 4
select has_column('public','staff_members','role','role kolonu var');                                                            -- 5
select has_column('public','staff_members','phone','phone kolonu var');                                                          -- 6
select has_column('public','staff_members','email','email kolonu var');                                                          -- 7
select has_column('public','staff_members','default_shift','default_shift kolonu var');                                          -- 8
select has_column('public','staff_members','weekly_shifts','weekly_shifts kolonu var');                                          -- 9
select hasnt_column('public','staff_members','user_id','user_id kolonu YOK (Y5-3b)');                                            -- 10
select has_column('public','staff_members','active','active kolonu var');                                                        -- 11

-- ════════════════════════════════════════════════════════════════════
-- (12)-(13) CHECK kısıtları — role/default_shift (brief Adım 2 AYNEN, yalnız
-- bu iki enum-benzeri kolon CHECK alır).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into staff_members (organization_id, name, role, default_shift)
    values ('37101010-1010-1010-1010-101010101011','Test','muduryardimcisi','sabah')$$,
  '23514', null, 'check: geçersiz role (6 slug dışı) reddedilir');                                                                -- 12
select throws_ok(
  $$insert into staff_members (organization_id, name, role, default_shift)
    values ('37101010-1010-1010-1010-101010101011','Test','ogretmen','gece')$$,
  '23514', null, 'check: geçersiz default_shift (4 slug dışı) reddedilir');                                                       -- 13

-- ════════════════════════════════════════════════════════════════════
-- (14)-(15) RLS SELECT — owner A37: org-A37'nin ÜÇ personel kaydını da görür
-- (aktif+pasif, status filtresiz), org-B37'yi GÖRMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from staff_members where organization_id='37101010-1010-1010-1010-101010101011'$$,
  array[3], 'RLS: owner org-A37''ün ÜÇ personel kaydını da görür');                                                               -- 14
select results_eq(
  $$select count(*)::int from staff_members where organization_id='37101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A37, org-B37''in personelini GÖRMEZ');                                                                -- 15
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (16)-(17) Y5-4b: öğretmen ve veli görünürlük iddiaları rol dışı üyelikle
-- birlikte çıktı.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (18)-(19) RLS SELECT — owner B37 (simetri): yalnız kendi org'unun
-- personelini görür, org-A37'yi GÖRMEZ (çapraz-kiracı izolasyon).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd37-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from staff_members where organization_id='37101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B37 kendi org''unun personelini görür (simetri)');                                                        -- 18
select results_eq(
  $$select count(*)::int from staff_members where organization_id='37101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B37 org-A37''ün personelini GÖRMEZ (çapraz-kiracı izolasyon)');                                           -- 19
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (20)-(22) Değişmezlik: yazma yolu yalnız G2'nin RPC'leri — owner bile
-- client'tan DOĞRUDAN insert/update/delete yapamaz (yalnız `grant select`
-- verildi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into staff_members (organization_id, name, role, default_shift)
    values ('37101010-1010-1010-1010-101010101011','Test','ogretmen','sabah')$$,
  '42501', 'permission denied for table staff_members',
  'değişmezlik: owner bile staff_members''e doğrudan INSERT edemez (grant seviyesinde)');                                        -- 20
select throws_ok(
  $$update staff_members set active = false where id = '37601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table staff_members',
  'değişmezlik: owner bile staff_members''i doğrudan UPDATE edemez (grant seviyesinde)');                                        -- 21
select throws_ok(
  $$delete from staff_members where id = '37601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table staff_members',
  'değişmezlik: owner bile staff_members''ten doğrudan DELETE edemez (grant seviyesinde)');                                      -- 22
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC: save_staff_member / archive_staff_member — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- (23) Başarı: owner A37 YENİ personel kaydeder (p_staff=null) — uuid döner.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare
  v_id uuid;
begin
  select public.save_staff_member(
    '37101010-1010-1010-1010-101010101011', null,
    '{"name":"Yeni Personel Otuzyedi","role":"yardimci","phone":"0555 111 22 33","email":"yeni37@ornek.local","defaultShift":"ogle","weeklyShifts":{"1":"sabah","3":"kapali"},"active":true}'::jsonb
  ) into v_id;
  if v_id is null then
    raise exception 'save_staff_member uuid dönmedi';
  end if;
  perform set_config('pgtap.staff_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.staff_id', true) is not null,
  'RPC save_staff_member: owner başarıyla YENİ personel kaydeder, uuid döner');                                                  -- 23
reset role;

-- (24) yeni satırın alanları DOĞRU (name/role/phone/email/default_shift/
-- weekly_shifts/active; Y5-3b: user_id kolonu düştü).
select results_eq(
  format($$select name, role, phone, email, default_shift, weekly_shifts, active
      from staff_members where id = %L$$, current_setting('pgtap.staff_id')::uuid),
  $$values ('Yeni Personel Otuzyedi'::text, 'yardimci'::text, '0555 111 22 33'::text, 'yeni37@ornek.local'::text,
            'ogle'::text, '{"1":"sabah","3":"kapali"}'::jsonb, true)$$,
  'save_staff_member: yeni satır DOĞRU alanlarla eklendi');                                                                      -- 24

-- (25) audit_log 'staff.saved' diff YALNIZ staff_id+role+active (AD/TELEFON/
-- E-POSTA SIZMAZ — TASARIM KARARI 3).
select ok(
  (select diff = jsonb_build_object('staff_id', current_setting('pgtap.staff_id')::uuid, 'role','yardimci','active',true)
   from audit_log where organization_id='37101010-1010-1010-1010-101010101011'
     and action='staff.saved' and entity_id=current_setting('pgtap.staff_id')::uuid),
  'save_staff_member: audit_log staff.saved diff YALNIZ staff_id/role/active taşır (ad/telefon/e-posta SIZMAZ)');                -- 25

-- (26) Y5-4b: "teacher save → yetkisiz" iddiası rol dışı üyelikle birlikte çıktı.

-- (27)-(35) KAPI 3 (girdi) — owner A37 bağlamında art arda geçersiz girdiler.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme","role":"muduryardimcisi","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: geçersiz rol-slug gecersiz_girdi ile reddedilir');                                                     -- 27

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme","role":"idari","phone":"","email":"","defaultShift":"gece","weeklyShifts":{},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: geçersiz default_shift gecersiz_girdi ile reddedilir');                                                -- 28

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"","role":"idari","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: boş ad gecersiz_girdi ile reddedilir');                                                                -- 29

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme","role":"idari","phone":"12345","email":"","defaultShift":"sabah","weeklyShifts":{},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: geçersiz telefon biçimi gecersiz_girdi ile reddedilir');                                               -- 30

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme","role":"idari","phone":"","email":"gecersiz-eposta","defaultShift":"sabah","weeklyShifts":{},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: geçersiz e-posta biçimi gecersiz_girdi ile reddedilir');                                               -- 31

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme","role":"idari","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{"6":"sabah"},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: weekly_shifts bilinmeyen anahtar ("6") gecersiz_girdi ile reddedilir');                                -- 32

select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme","role":"idari","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{"1":"gece"},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: weekly_shifts geçersiz değer ("gece") gecersiz_girdi ile reddedilir');                                 -- 33

-- (34) Y5-3b: userId anahtarı artık OKUNMAZ — BAŞKA ORG üyesinin (owner-b37) id'si
-- gönderilse de anahtar yok sayılır ve kayıt oluşur (eski korelasyon kapısı
-- gövdeden çıktı; kolon düştü).
select isnt(
  public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme Otuzdort","role":"idari","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{},"userId":"dddddd37-0000-0000-0000-000000000001","active":true}'::jsonb),
  null::uuid,
  'RPC save_staff_member: BAŞKA ORG üyesinin userId''si yok sayılır, kayıt oluşur (Y5-3b)');                                    -- 34

-- (35) update modunda satır BAŞKA ORG'a ait (org-B37'nin Idari37 Dort kaydı,
-- p_org=org-A37 ile güncellenmeye çalışılır) → gecersiz_girdi.
select throws_ok(
  $$select public.save_staff_member('37101010-1010-1010-1010-101010101011', '37601000-0000-0000-0000-000000000004',
    '{"name":"Deneme","role":"idari","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{},"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_staff_member: update modunda BAŞKA ORG''un satırı gecersiz_girdi ile reddedilir (org-korelasyon)');                  -- 35
reset role;

-- (36) Başarı: owner MEVCUT personeli GÜNCELLER (Asci37 Iki, ...002) — active
-- toggle false'a çeker (brief AYNEN "active toggle da buradan").
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
begin
  perform public.save_staff_member(
    '37101010-1010-1010-1010-101010101011', '37601000-0000-0000-0000-000000000002',
    '{"name":"Asci37 Iki Guncel","role":"asci","phone":"0555 999 88 77","email":"","defaultShift":"tam-gun","weeklyShifts":{},"active":false}'::jsonb
  );
end;
$$;
reset role;
select results_eq(
  $$select name, active from staff_members where id = '37601000-0000-0000-0000-000000000002'$$,
  $$values ('Asci37 Iki Guncel'::text, false)$$,
  'save_staff_member: MEVCUT personel güncellenir (ad + active=false toggle)');                                                  -- 36

-- ════════════════════════════════════════════════════════════════════
-- RPC: archive_staff_member.
-- ════════════════════════════════════════════════════════════════════

-- (37) Başarı: owner personeli ARŞİVLER (Ogretmen37 Bir, ...001) — active=false.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
begin
  perform public.archive_staff_member('37101010-1010-1010-1010-101010101011', '37601000-0000-0000-0000-000000000001');
end;
$$;
reset role;
select results_eq(
  $$select active from staff_members where id = '37601000-0000-0000-0000-000000000001'$$,
  array[false], 'RPC archive_staff_member: owner başarıyla ARŞİVLER (active=false)');                                            -- 37

-- (38) audit_log 'staff.deleted' diff YALNIZ staff_id (HARD-DELETE YOLU YOK).
select ok(
  (select diff = jsonb_build_object('staff_id', '37601000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id='37101010-1010-1010-1010-101010101011'
     and action='staff.deleted' and entity_id='37601000-0000-0000-0000-000000000001'),
  'archive_staff_member: audit_log staff.deleted diff YALNIZ staff_id taşır');                                                   -- 38

-- (39) durum-makinesi: ÇİFT-ARŞİVLEME gecersiz_durum.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.archive_staff_member('37101010-1010-1010-1010-101010101011', '37601000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_durum',
  'RPC archive_staff_member: zaten pasif personel tekrar arşivlenemez (gecersiz_durum)');                                        -- 39
reset role;

-- (40) Y5-4b: "teacher archive → yetkisiz" iddiası rol dışı üyelikle birlikte çıktı.

-- (41) org-korelasyon: owner A37, org-B37'nin personelini (Idari37 Dort,
-- ...004) KENDİ org'uyla arşivlemeye çalışır → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.archive_staff_member('37101010-1010-1010-1010-101010101011', '37601000-0000-0000-0000-000000000004')$$,
  'P0001', 'gecersiz_girdi',
  'RPC archive_staff_member: owner A37, org-B37''in personelini KENDİ org''uyla arşivleyemez (çapraz-kiracı izolasyon)');        -- 41
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Eski import_teachers_to_staff fikstürü (işlev Y4-7'de düştü; iddiaları
-- çıktı). Y5-4b: demo org'daki öğretmen hesabı ve üyeliği de çıktı (hiçbir
-- iddia bakmıyordu; rol dışı üyelik yalnız duman dosyasında).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- FİX TURU 1 (G4 incelemesi bulgusu — Important): save_staff_member'ın
-- user_id korelasyon guard'ı yalnız status='active' kontrol ediyordu — rol
-- kısıtı YOKTU, bir owner/admin bir PARENT'ın user_id'sini staff kaydına
-- köprüleyebiliyordu. Düzeltme: guard'a `role in ('teacher','admin','owner')`
-- eklendi (20260806140000_personel_rpc.sql) — parent'a köprü artık kapalı.
-- Y5-3b (20261210100000): köprü kolonu ve guard gövdeden çıktı; userId anahtarı
-- artık OKUNMAZ.
-- ════════════════════════════════════════════════════════════════════

-- (42) Y5-3b: PARENT üyenin (org-A37'nin kendi velisi, cccccc37) id'si userId
-- anahtarıyla gönderilse de anahtar yok sayılır ve kayıt oluşur (köprü kurulamaz:
-- kolon yok). Y5-4b: cccccc37'nin üyeliği çıktı; hesap üyeliksiz kalır.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  public.save_staff_member('37101010-1010-1010-1010-101010101011', null,
    '{"name":"Deneme Kirkiki","role":"idari","phone":"","email":"","defaultShift":"sabah","weeklyShifts":{},"userId":"cccccc37-0000-0000-0000-000000000001","active":true}'::jsonb),
  null::uuid,
  'RPC save_staff_member: PARENT üyenin userId''si yok sayılır, kayıt oluşur (Y5-3b)');                                         -- 42
reset role;

select * from finish();
rollback;
