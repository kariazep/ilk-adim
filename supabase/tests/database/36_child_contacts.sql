-- Dalga 3 (sağlık & kayıt) Görev 17 — child_contacts + add_child_contact /
-- resolve_child_contact / update_child_contact /
-- delete_child_contact testleri. Kaynak: .superpowers/sdd/2026-08-05-dalga-3-
-- saglik-kayit/gorev-17-brief.md Adım 2 (assert listesi AYNEN) + iskelet:
-- 35_absence_notices.sql (iki-org + rol-daraltmalı RLS + FOR UPDATE durum-
-- makinesi akışı resolve_kvkk_request/resolve_absence_notice emsalinden).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/36_child_contacts.sql"
-- (son dosya 35_absence_notices.sql idi, child_contacts YENİ bir tablo).
--
-- FİX TURU 1 (inceleme — Important + 2 ucuz minor): update_child_contact/
-- delete_child_contact İLK yazımda audit YAZMIYORDU (izsiz yazma yüzeyi —
-- can_pickup sessizce değişebiliyor/onaylı kayıt izsiz silinebiliyordu).
-- Eklenenler: (55) update_child_contact KAPI 3 girdi — geçersiz telefon
-- (Minor 1); (59) contact.updated audit assert'i; (65) contact.deleted audit
-- assert'i. plan() 63'ten 66'ya çıktı.
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): request_child_contact
-- düştü → (37)-(43) kalktı: plan(66) → plan(59). resolve_child_contact
-- iddiaları (44)-(53) AYNEN durur; çözdükleri bekleyen talep artık Kurulum'daki
-- contact4'tür (veli talebi). Numaralar yeniden yazılmaz.
--
-- Y5-2: child_contacts_guardian_select ve guardians.user_id düştü → iki olumlu veli
-- iddiası (21) ve (51) kalktı: plan(59) → plan(57). Numaralar yeniden yazılmaz.

begin;
create extension if not exists pgtap with schema extensions;
-- Y5-3: plan(57) → plan(57). "öğretmen KENDİ sınıfının İKİ kişi kaydını görür"
-- (19) "GÖREMEZ"e çevrildi (child_contacts_teacher_select düştü).
select plan(49); -- Y5-4b: 57→49 — öğretmen A36 ve veli A36'nın sekiz iddiası (19, 20, 27, 28, 44, 45, 54, 61) iki üyelikle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A36: owner; çocuk1 S1'de, çocuk2 S2'de. Y5-4b: teacher ve parent
--   üyelikleri ile veli fikstürü çıktı; parent-a36 hesabı üyeliksiz kalır
--   (contact4'ün requested_by'ı).
-- Org B36: owner (izolasyon hedefi) — kendi sınıfı/çocuğu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa36-0000-0000-0000-000000000001','authenticated','authenticated','owner-a36@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc36-0000-0000-0000-000000000001','authenticated','authenticated','parent-a36@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd36-0000-0000-0000-000000000001','authenticated','authenticated','owner-b36@test.local', now());

insert into organizations (id, name, slug) values
  ('36101010-1010-1010-1010-101010101011','Okul A36','okul-a36-test'),
  ('36101010-1010-1010-1010-101010101012','Okul B36','okul-b36-test');

insert into organization_members (organization_id, user_id, role) values
  ('36101010-1010-1010-1010-101010101011','aaaaaa36-0000-0000-0000-000000000001','owner'),
  ('36101010-1010-1010-1010-101010101012','dddddd36-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('36201000-0000-0000-0000-000000000001','36101010-1010-1010-1010-101010101011','SinifA36-1','2026-2027'),
  ('36201000-0000-0000-0000-000000000002','36101010-1010-1010-1010-101010101011','SinifA36-2','2026-2027'),
  ('36201000-0000-0000-0000-000000000003','36101010-1010-1010-1010-101010101012','SinifB36-1','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('36401000-0000-0000-0000-000000000001','36101010-1010-1010-1010-101010101011','36201000-0000-0000-0000-000000000001','Cocuk36','Bir','2023-01-01'),
  ('36401000-0000-0000-0000-000000000002','36101010-1010-1010-1010-101010101011','36201000-0000-0000-0000-000000000002','Cocuk36','Iki','2023-02-02'),
  ('36401000-0000-0000-0000-000000000003','36101010-1010-1010-1010-101010101012','36201000-0000-0000-0000-000000000003','Cocuk36','Uc','2023-03-03');

-- Fixture doğrudan-insert (superuser, RLS bypass) — yapı/RLS testleri için;
-- RPC üzerinden gelen GERÇEK kayıtlar aşağıda (RPC bölümü) ayrıca eklenir.
-- contact1: org A / çocuk1 (S1) / approved (personel eklemiş gibi). contact2:
-- org A / çocuk2 (S2) / pending, requested_by=owner (fixture — gerçek akışta
-- yalnız parent önerebilir, burada YALNIZ RLS/rol-daraltma + "yalnız approved
-- üstünde" testleri için FK-geçerli bir requested_by). contact3: org B /
-- çocuk3 / approved. contact4: org A / çocuk1 (S1) / pending, requested_by=
-- veli — parent'ın KENDİ çocuğunun pending talebini de görmesi gerektiğini
-- kanıtlamak için (child-bazlı RLS, status filtresiz).
insert into child_contacts (id, organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by) values
  ('36601000-0000-0000-0000-000000000001','36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Fixture Onayli Bir','Teyze','05551110001',true,'approved',null),
  ('36601000-0000-0000-0000-000000000002','36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000002','Fixture Bekleyen Iki','Amca','05551110002',false,'pending','aaaaaa36-0000-0000-0000-000000000001'),
  ('36601000-0000-0000-0000-000000000003','36101010-1010-1010-1010-101010101012','36401000-0000-0000-0000-000000000003','Fixture B Uc','Dayi','05551110003',true,'approved',null),
  ('36601000-0000-0000-0000-000000000004','36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Fixture Bekleyen Bir','Komsu','05551110004',false,'pending','cccccc36-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- (1)-(12) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','child_contacts','child_contacts tablosu var');                                                       -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='child_contacts'),
  true, 'child_contacts RLS açık');                                                                                              -- 2
select has_column('public','child_contacts','organization_id','organization_id kolonu var');                                    -- 3
select has_column('public','child_contacts','child_id','child_id kolonu var');                                                  -- 4
select has_column('public','child_contacts','name','name kolonu var');                                                          -- 5
select has_column('public','child_contacts','relationship','relationship kolonu var');                                          -- 6
select has_column('public','child_contacts','phone','phone kolonu var');                                                        -- 7
select has_column('public','child_contacts','can_pickup','can_pickup kolonu var');                                              -- 8
select has_column('public','child_contacts','status','status kolonu var');                                                      -- 9
select has_column('public','child_contacts','requested_by','requested_by kolonu var');                                          -- 10
select has_column('public','child_contacts','resolved_by','resolved_by kolonu var');                                            -- 11
select has_column('public','child_contacts','resolution_note','resolution_note kolonu var');                                    -- 12

-- ════════════════════════════════════════════════════════════════════
-- (13)-(16) CHECK kısıtları — RPC girdi kapısının SQL-seviyesi aynası
-- (savunma derinliği).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into child_contacts (organization_id, child_id, name, relationship, phone, status)
    values ('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Test','Teyze','05551234567','beklemede')$$,
  '23514', null, 'check: geçersiz status (pending|approved|rejected dışı) reddedilir');                                          -- 13
select throws_ok(
  $$insert into child_contacts (organization_id, child_id, name, relationship, phone)
    values ('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Test','Teyze','abc-gecersiz')$$,
  '23514', null, 'check: geçersiz telefon biçimi (regex dışı) reddedilir');                                                      -- 14
select throws_ok(
  $$insert into child_contacts (organization_id, child_id, name, relationship, phone)
    values ('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','','Teyze','05551234567')$$,
  '23514', null, 'check: boş name reddedilir');                                                                                  -- 15
select throws_ok(
  format($$insert into child_contacts (organization_id, child_id, name, relationship, phone)
    values ('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Test',%L,'05551234567')$$,
    repeat('a', 61)),
  '23514', null, 'check: relationship 61 karakter (60 sınırı aşımı) reddedilir');                                                -- 16

-- ════════════════════════════════════════════════════════════════════
-- (17)-(18) RLS SELECT — owner A36: org-A36'ün ÜÇ kaydını da görür (contact1/
--    2/4), org-B36'ı GÖRMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from child_contacts where organization_id='36101010-1010-1010-1010-101010101011'$$,
  array[3], 'RLS: owner org-A36''ün ÜÇ kişi kaydını da görür');                                                                  -- 17
select results_eq(
  $$select count(*)::int from child_contacts where organization_id='36101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A36, org-B36''in kaydını GÖRMEZ');                                                                   -- 18
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (19)-(20) Y5-4b: öğretmen görünürlük bloğu rol dışı üyelikle birlikte çıktı.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (21) Y5-2: "veli çocuk1'in İKİ kaydını da görür" iddiası child_contacts_guardian_select
--    ve guardians.user_id ile birlikte kalktı.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (22)-(23) RLS SELECT — owner B36 (simetri): yalnız kendi org'unun kaydını
--    görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from child_contacts where organization_id='36101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B36 kendi org''unun kişi kaydını görür (simetri)');                                                      -- 22
select results_eq(
  $$select count(*)::int from child_contacts where organization_id='36101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B36 org-A36''ün kayıtlarını GÖRMEZ (çapraz-kiracı izolasyon)');                                          -- 23
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (24)-(26) Değişmezlik: yazma yolu yalnız RPC'ler — owner bile client'tan
--    DOĞRUDAN insert/update/delete yapamaz (yalnız `grant select` verildi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into child_contacts (organization_id, child_id, name, relationship, phone)
    values ('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Test','Teyze','05551234567')$$,
  '42501', 'permission denied for table child_contacts',
  'değişmezlik: owner bile child_contacts''e doğrudan INSERT edemez (grant seviyesinde)');                                      -- 24
select throws_ok(
  $$update child_contacts set status = 'rejected' where id = '36601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table child_contacts',
  'değişmezlik: owner bile child_contacts''i doğrudan UPDATE edemez (grant seviyesinde)');                                      -- 25
select throws_ok(
  $$delete from child_contacts where id = '36601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table child_contacts',
  'değişmezlik: owner bile child_contacts''ten doğrudan DELETE edemez (grant seviyesinde)');                                    -- 26
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC'ler — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- ── add_child_contact ──────────────────────────────────────────────

-- (27)-(28) Y5-4b: veli ve öğretmen rol kapısı iddiaları rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (29) KAPI 3 (girdi): geçersiz telefon → gecersiz_girdi.
select throws_ok(
  $$select public.add_child_contact('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Test','Teyze','abc-gecersiz',true)$$,
  'P0001', 'gecersiz_girdi',
  'RPC add_child_contact: geçersiz telefon gecersiz_girdi ile reddedilir');                                                      -- 29

-- (30) KAPI 3 (girdi): name 121 karakter → gecersiz_girdi.
select throws_ok(
  format($$select public.add_child_contact('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001',%L,'Teyze','05551234567',true)$$,
    repeat('a', 121)),
  'P0001', 'gecersiz_girdi',
  'RPC add_child_contact: 121 karakterlik name gecersiz_girdi ile reddedilir');                                                  -- 30

-- (31) KAPI 3 (girdi): relationship 61 karakter → gecersiz_girdi.
select throws_ok(
  format($$select public.add_child_contact('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000001','Test',%L,'05551234567',true)$$,
    repeat('a', 61)),
  'P0001', 'gecersiz_girdi',
  'RPC add_child_contact: 61 karakterlik relationship gecersiz_girdi ile reddedilir');                                           -- 31

-- (32) org-korelasyon: owner org-A36, org-B36'nın çocuğu (çocuk3) için kişi
-- eklemeye çalışır (p_org=A36, p_child=çocuk3) → yetkisiz.
select throws_ok(
  $$select public.add_child_contact('36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000003','Test','Teyze','05551234567',true)$$,
  'P0001', 'yetkisiz',
  'RPC add_child_contact: owner org-A36, BAŞKA ORG''UN çocuğu için yetkisiz');                                                   -- 32

-- (33) Başarı: owner çocuk2 için yeni onaylı kişi ekler — uuid döner.
do $$
declare
  v_id uuid;
begin
  select public.add_child_contact(
    '36101010-1010-1010-1010-101010101011','36401000-0000-0000-0000-000000000002',
    'Yeni Kisi', 'Yeni Yakin', '05559998877', true
  ) into v_id;
  if v_id is null then
    raise exception 'add_child_contact uuid dönmedi';
  end if;
  perform set_config('pgtap.add_contact_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.add_contact_id', true) is not null,
  'RPC add_child_contact: başarıyla uuid döner');                                                                                -- 33

-- (34) yeni satır: status=approved, requested_by=null.
select results_eq(
  format($$select status, requested_by is null from child_contacts where id = %L$$,
    current_setting('pgtap.add_contact_id')::uuid),
  $$values ('approved'::text, true)$$,
  'add_child_contact: yeni satır status=approved + requested_by=null (personel doğrudan onaylı)');                              -- 34

-- (35) audit_log satırı yazıldı (action=contact.requested, entity_id=çocuk2,
-- diff.status=approved).
select results_eq(
  format($$select count(*)::int from audit_log where organization_id='36101010-1010-1010-1010-101010101011'
      and action='contact.requested' and entity_id='36401000-0000-0000-0000-000000000002'
      and diff->>'contact_id' = %L and diff->>'status' = 'approved'$$,
    current_setting('pgtap.add_contact_id')),
  array[1], 'add_child_contact: audit_log''a contact.requested (status=approved) satırı YAZILDI');                              -- 35

-- (36) audit diff veri-minimizasyonu: name/phone SIZMAZ (yalnız contact_id/
-- relationship/can_pickup/status).
select ok(
  (select not (diff ? 'name') and not (diff ? 'phone')
     and diff = jsonb_build_object('contact_id', current_setting('pgtap.add_contact_id')::uuid,
                                    'relationship', 'Yeni Yakin', 'can_pickup', true, 'status', 'approved')
   from audit_log where organization_id='36101010-1010-1010-1010-101010101011'
     and action='contact.requested' and diff->>'contact_id' = current_setting('pgtap.add_contact_id')),
  'add_child_contact: audit diff yalnız contact_id/relationship/can_pickup/status taşır (ADI/TELEFON SIZMAZ)');                 -- 36
reset role;

-- ── resolve_child_contact ─────────────────────────────────────────

-- Y4-10: çözülecek bekleyen talep Kurulum'daki contact4'tür (veli talebi).
select set_config('pgtap.req_contact_id','36601000-0000-0000-0000-000000000004', false);

-- (44)-(45) Y5-4b: veli ve öğretmen resolve reddi iddiaları rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (46) REDDE not zorunlu: p_approve=false + p_note=null → gecersiz_girdi.
select throws_ok(
  format($$select public.resolve_child_contact('36101010-1010-1010-1010-101010101011',%L,false,null)$$,
    current_setting('pgtap.req_contact_id')::uuid),
  'P0001', 'gecersiz_girdi',
  'RPC resolve_child_contact: REDDE (p_approve=false) not olmadan gecersiz_girdi ile reddedilir');                               -- 46

-- (47) başarısız redde SONRASI: talep hâlâ 'pending'.
select results_eq(
  format($$select status from child_contacts where id = %L$$, current_setting('pgtap.req_contact_id')::uuid),
  $$values ('pending'::text)$$,
  'resolve_child_contact: başarısız redde SONRASI talep hâlâ pending');                                                          -- 47

-- (48) Başarı: owner ONAYLAR.
do $$
begin
  perform public.resolve_child_contact(
    '36101010-1010-1010-1010-101010101011',
    current_setting('pgtap.req_contact_id')::uuid,
    true, 'Uygun görüldü.'
  );
end;
$$;
select ok(true, 'RPC resolve_child_contact: owner başarıyla ONAYLAR (hata fırlatmadı)');                                         -- 48

-- (49) satır: status=approved + resolved_by/resolved_at dolduruldu.
select results_eq(
  format($$select status, resolved_by, (resolved_at is not null) from child_contacts where id = %L$$,
    current_setting('pgtap.req_contact_id')::uuid),
  $$values ('approved'::text, 'aaaaaa36-0000-0000-0000-000000000001'::uuid, true)$$,
  'resolve_child_contact: durum approved + resolved_by/resolved_at dolduruldu');                                                 -- 49

-- (50) audit_log satırı yazıldı (action=contact.resolved, entity_id=çocuk1,
-- diff.status=approved).
select results_eq(
  format($$select count(*)::int from audit_log where organization_id='36101010-1010-1010-1010-101010101011'
      and action='contact.resolved' and entity_id='36401000-0000-0000-0000-000000000001'
      and diff->>'contact_id' = %L and diff->>'status' = 'approved'$$,
    current_setting('pgtap.req_contact_id')),
  array[1], 'resolve_child_contact: audit_log''a contact.resolved (status=approved) satırı YAZILDI');                           -- 50
reset role;

-- (51) Y5-2: "onay → veli approved listesinde görür" iddiası veli politikasıyla
-- birlikte kalktı.

-- (52) durum-makinesi: ÇÖZÜLMÜŞ talep tekrar resolve edilirse gecersiz_durum.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.resolve_child_contact('36101010-1010-1010-1010-101010101011',%L,true,null)$$,
    current_setting('pgtap.req_contact_id')::uuid),
  'P0001', 'gecersiz_durum',
  'RPC resolve_child_contact: zaten ÇÖZÜLMÜŞ talep tekrar resolve edilemez (gecersiz_durum)');                                   -- 52
reset role;

-- (53) org-B izolasyon: owner B36, KENDİ org'unu vererek org-A36'in talebini
-- resolve etmeye çalışır → gecersiz_girdi (satır bulunamaz).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.resolve_child_contact('36101010-1010-1010-1010-101010101012',%L,true,null)$$,
    current_setting('pgtap.req_contact_id')::uuid),
  'P0001', 'gecersiz_girdi',
  'RPC resolve_child_contact: owner B36, org-A36''ın talebini KENDİ org''uyla resolve edemez (çapraz-kiracı izolasyon)');        -- 53
reset role;

-- ── update_child_contact ──────────────────────────────────────────

-- (54) Y5-4b: öğretmen rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (55) Minor 1 (inceleme): KAPI 3 girdi — geçersiz telefonla update_child_
-- contact → gecersiz_girdi (approved kayıt üzerinde, KAPI sırası: rol→
-- abonelik→girdi→FOR UPDATE/durum — girdi kapısı durum kontrolünden ÖNCE
-- çalışır).
select throws_ok(
  $$select public.update_child_contact('36101010-1010-1010-1010-101010101011','36601000-0000-0000-0000-000000000001','Yeni Ad','Teyze','abc-gecersiz',true)$$,
  'P0001', 'gecersiz_girdi',
  'RPC update_child_contact: geçersiz telefon gecersiz_girdi ile reddedilir');                                                   -- 55

-- (56) YALNIZ approved üstünde: pending kayıt (contact2 fixture) düzenlenemez
-- → gecersiz_durum.
select throws_ok(
  $$select public.update_child_contact('36101010-1010-1010-1010-101010101011','36601000-0000-0000-0000-000000000002','Yeni Ad','Amca','05551234567',false)$$,
  'P0001', 'gecersiz_durum',
  'RPC update_child_contact: pending kayıt düzenlenemez (YALNIZ approved üstünde, gecersiz_durum)');                             -- 56

-- (57) Başarı: owner approved kaydı (contact1) günceller.
select lives_ok(
  $$select public.update_child_contact('36101010-1010-1010-1010-101010101011','36601000-0000-0000-0000-000000000001','Guncel Ad','Yeni Yakinlik','05559990001',false)$$,
  'RPC update_child_contact: owner approved kaydı başarıyla günceller (hata fırlatmadı)');                                       -- 57

-- (58) satır alanları güncellendi.
select results_eq(
  $$select name, relationship, phone, can_pickup from child_contacts where id = '36601000-0000-0000-0000-000000000001'$$,
  $$values ('Guncel Ad'::text, 'Yeni Yakinlik'::text, '05559990001'::text, false)$$,
  'update_child_contact: satır alanları (name/relationship/phone/can_pickup) DOĞRU güncellendi');                                -- 58
reset role;

-- (59) FİX TURU 1 (inceleme — Important): audit_log satırı yazıldı (action=
-- contact.updated, entity_id=çocuk1, diff.contact_id/can_pickup — ad/telefon
-- SIZMAZ). superuser bağlamında sorgulanır (audit_log_select yalnız owner/
-- admin'e açık — absence_notices'teki 31→32 reset role kalıbı AYNEN).
select ok(
  (select not (diff ? 'name') and not (diff ? 'phone') and not (diff ? 'relationship')
     and diff = jsonb_build_object('contact_id', '36601000-0000-0000-0000-000000000001'::uuid, 'can_pickup', false)
   from audit_log where organization_id='36101010-1010-1010-1010-101010101011'
     and action='contact.updated' and entity_id='36401000-0000-0000-0000-000000000001'
     and diff->>'contact_id' = '36601000-0000-0000-0000-000000000001'),
  'update_child_contact: audit_log''a contact.updated satırı YAZILDI (yalnız contact_id/can_pickup, ADI/TELEFON SIZMAZ)');       -- 59

-- (60) org-B izolasyon: owner B36 org-A36'ın (approved) kaydını KENDİ
-- org'uyla güncellemeye çalışır → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.update_child_contact('36101010-1010-1010-1010-101010101012','36601000-0000-0000-0000-000000000001','X','Y','05551234567',true)$$,
  'P0001', 'gecersiz_girdi',
  'RPC update_child_contact: owner B36, org-A36''ın kaydını KENDİ org''uyla güncelleyemez (çapraz-kiracı izolasyon)');           -- 60
reset role;

-- ── delete_child_contact ──────────────────────────────────────────

-- (61) Y5-4b: öğretmen rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (62) YALNIZ approved üstünde: pending kayıt (contact2 fixture) silinemez →
-- gecersiz_durum.
select throws_ok(
  $$select public.delete_child_contact('36101010-1010-1010-1010-101010101011','36601000-0000-0000-0000-000000000002')$$,
  'P0001', 'gecersiz_durum',
  'RPC delete_child_contact: pending kayıt silinemez (YALNIZ approved üstünde, gecersiz_durum)');                                -- 62
reset role;

-- (63) org-B izolasyon: owner B36 org-A36'ın (approved) kaydını KENDİ
-- org'uyla silmeye çalışır → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_child_contact('36101010-1010-1010-1010-101010101012','36601000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_girdi',
  'RPC delete_child_contact: owner B36, org-A36''ın kaydını KENDİ org''uyla silemez (çapraz-kiracı izolasyon)');                 -- 63
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (64) Başarı: owner approved kaydı (contact1, can_pickup=false — test 57'de
-- güncellenmişti) siler.
select lives_ok(
  $$select public.delete_child_contact('36101010-1010-1010-1010-101010101011','36601000-0000-0000-0000-000000000001')$$,
  'RPC delete_child_contact: owner approved kaydı başarıyla siler (hata fırlatmadı)');                                           -- 64
reset role;

-- (65) FİX TURU 1 (inceleme — Important): audit_log satırı yazıldı (action=
-- contact.deleted, entity_id=çocuk1, diff.can_pickup = SİLİNMEDEN ÖNCEKİ
-- değer=false — test 57'nin güncellediği değer). superuser bağlamında
-- sorgulanır (rol reset EDİLDİ, absence_notices kalıbı AYNEN).
select ok(
  (select not (diff ? 'name') and not (diff ? 'phone') and not (diff ? 'relationship')
     and diff = jsonb_build_object('contact_id', '36601000-0000-0000-0000-000000000001'::uuid, 'can_pickup', false)
   from audit_log where organization_id='36101010-1010-1010-1010-101010101011'
     and action='contact.deleted' and entity_id='36401000-0000-0000-0000-000000000001'
     and diff->>'contact_id' = '36601000-0000-0000-0000-000000000001'),
  'delete_child_contact: audit_log''a contact.deleted satırı YAZILDI (can_pickup=silinmeden ÖNCEKİ değer, ADI/TELEFON SIZMAZ)');  -- 65

-- (66) satır GERÇEKTEN silindi.
select results_eq(
  $$select count(*)::int from child_contacts where id = '36601000-0000-0000-0000-000000000001'$$,
  array[0], 'delete_child_contact: satır GERÇEKTEN silindi (count=0)');                                                          -- 66

select * from finish();
rollback;
