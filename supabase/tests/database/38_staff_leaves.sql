-- Dalga 4 (operasyon) Görev 4 — staff_leaves + create_staff_leave/resolve_
-- staff_leave testleri. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-
-- operasyon/gorev-4-brief.md (Görev 4 Adım 2, assert listesi AYNEN) +
-- iskelet: 36_child_contacts.sql/37_staff_members.sql (iki-org + rol-
-- daraltmalı RLS + FOR UPDATE durum-makinesi akışı emsali).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/38_staff_leaves.sql"
-- (son dosya 37_staff_members.sql idi).

begin;
create extension if not exists pgtap with schema extensions;
select plan(40); -- Y5-3: 49→49 — "teacher KENDİ köprülü kaydı için başarıyla açar" (30) "yetkisiz"e çevrildi; staffA talebi owner çağrısıyla açılır, (31) requested_by beklentisi owner · Y5-3b: 49→49 — (18) "teacher YALNIZ kendi köprülü kaydının iznini görür" "HİÇBİR izni GÖREMEZ"e çevrildi (staff_leaves_kendi_select ve staff_members.user_id düştü) · Y5-4b: 49→40 — teacher-a38 ve parent-a38'in dokuz iddiası (18, 19, 20, 26, 30, 32, 33, 39, 40) iki üyelikle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A38: owner. Y5-4b: teacher-a38 ve parent-a38 üyelikleri çıktı;
--   teacher-a38 hesabı üyeliksiz kalır (leaveA'nın requested_by'ı).
-- Org B38: owner (izolasyon hedefi) — kendi personeli/izni.
-- Y5-3b (20261210100000): staff_members.user_id düştü; teacher-a38'i staffA'ya,
--   parent-a38'i staffC'ye bağlayan köprüler fikstürden çıktı. Aşağıdaki tarihçe
--   notlarında "köprülü" diye anılan kayıtlar artık hiçbir hesaba bağlı değildir.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa38-0000-0000-0000-000000000001','authenticated','authenticated','owner-a38@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb38-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a38@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd38-0000-0000-0000-000000000001','authenticated','authenticated','owner-b38@test.local', now());

insert into organizations (id, name, slug) values
  ('38101010-1010-1010-1010-101010101011','Okul A38','okul-a38-test'),
  ('38101010-1010-1010-1010-101010101012','Okul B38','okul-b38-test');

insert into organization_members (organization_id, user_id, role) values
  ('38101010-1010-1010-1010-101010101011','aaaaaa38-0000-0000-0000-000000000001','owner'),
  ('38101010-1010-1010-1010-101010101012','dddddd38-0000-0000-0000-000000000001','owner');

-- staff_members fixture (doğrudan-insert, superuser, RLS bypass):
-- staffA: org A38, öğretmen (aktif).
-- staffB: org A38, aşçı (aktif).
-- staffC: org A38, idari (aktif) — "teacher BAŞKASI için açamaz" testinin fixture'ı.
-- staffE: org A38, PASİF (active=false) — "staff aktif" guard'ı testi.
-- staffD: org B38, kendi personeli — çapraz-kiracı izolasyon hedefi.
insert into staff_members (id, organization_id, name, role, default_shift, active) values
  ('38601000-0000-0000-0000-000000000001','38101010-1010-1010-1010-101010101011','Ogretmen38 Bir','ogretmen','sabah',true),
  ('38601000-0000-0000-0000-000000000002','38101010-1010-1010-1010-101010101011','Asci38 Iki','asci','tam-gun',true),
  ('38601000-0000-0000-0000-000000000003','38101010-1010-1010-1010-101010101011','Idari38 Uc','idari','ogle',true),
  ('38601000-0000-0000-0000-000000000004','38101010-1010-1010-1010-101010101011','Temizlik38 Dort','temizlik','kapali',false),
  ('38601000-0000-0000-0000-000000000005','38101010-1010-1010-1010-101010101012','Ogretmen38 Bes','ogretmen','sabah',true)
on conflict (id) do nothing;

-- staff_leaves fixture (doğrudan-insert) — RLS/yapı testleri için: leaveA
-- (staffA, pending), leaveB (staffB, pending — "teacher 1 görür" testinin
-- İKİNCİ kaydı), leaveC (org B38, staffD, pending — çapraz-kiracı hedefi).
insert into staff_leaves (id, organization_id, staff_id, type, start_date, end_date, status, requested_by) values
  ('38701000-0000-0000-0000-000000000001','38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000001','yillik','2026-01-05','2026-01-09','pending','bbbbbb38-0000-0000-0000-000000000001'),
  ('38701000-0000-0000-0000-000000000002','38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000002','hastalik','2026-02-02','2026-02-03','pending','aaaaaa38-0000-0000-0000-000000000001'),
  ('38701000-0000-0000-0000-000000000003','38101010-1010-1010-1010-101010101012','38601000-0000-0000-0000-000000000005','ucretsiz','2026-03-01','2026-03-01','pending','dddddd38-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- (1)-(12) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','staff_leaves','staff_leaves tablosu var');                                                             -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='staff_leaves'),
  true, 'staff_leaves RLS açık');                                                                                                  -- 2
select has_column('public','staff_leaves','organization_id','organization_id kolonu var');                                        -- 3
select has_column('public','staff_leaves','staff_id','staff_id kolonu var');                                                      -- 4
select has_column('public','staff_leaves','type','type kolonu var');                                                              -- 5
select has_column('public','staff_leaves','start_date','start_date kolonu var');                                                  -- 6
select has_column('public','staff_leaves','end_date','end_date kolonu var');                                                      -- 7
select has_column('public','staff_leaves','note','note kolonu var');                                                              -- 8
select has_column('public','staff_leaves','status','status kolonu var');                                                          -- 9
select has_column('public','staff_leaves','requested_by','requested_by kolonu var');                                              -- 10
select has_column('public','staff_leaves','resolved_by','resolved_by kolonu var');                                                -- 11
select has_column('public','staff_leaves','resolution_note','resolution_note kolonu var');                                        -- 12

-- ════════════════════════════════════════════════════════════════════
-- (13)-(15) CHECK kısıtları.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, requested_by)
    values ('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000001','babil-izni','2026-01-01','2026-01-02','aaaaaa38-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: geçersiz type (4 slug dışı) reddedilir');                                                                  -- 13
select throws_ok(
  $$insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, status, requested_by)
    values ('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000001','yillik','2026-01-01','2026-01-02','beklemede','aaaaaa38-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: geçersiz status (pending|approved|rejected dışı) reddedilir');                                            -- 14
select throws_ok(
  $$insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, requested_by)
    values ('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000001','yillik','2026-01-10','2026-01-05','aaaaaa38-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: end_date < start_date (staff_leaves_date_check) reddedilir');                                             -- 15

-- ════════════════════════════════════════════════════════════════════
-- (16)-(22) RLS SELECT.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from staff_leaves where organization_id='38101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A38''ün İKİ izin kaydını da görür');                                                                   -- 16
select results_eq(
  $$select count(*)::int from staff_leaves where organization_id='38101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A38, org-B38''in izin kaydını GÖRMEZ');                                                                -- 17
reset role;

-- (18)-(20) Y5-4b: teacher ve veli görünürlük iddiaları rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd38-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from staff_leaves where organization_id='38101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B38 kendi org''unun izin kaydını görür (simetri)');                                                        -- 21
select results_eq(
  $$select count(*)::int from staff_leaves where organization_id='38101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B38 org-A38''ün izin kaydını GÖRMEZ (çapraz-kiracı izolasyon)');                                           -- 22
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (23)-(25) Değişmezlik: yazma yolu yalnız RPC'ler.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, requested_by)
    values ('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000001','yillik','2026-01-01','2026-01-02','aaaaaa38-0000-0000-0000-000000000001')$$,
  '42501', 'permission denied for table staff_leaves',
  'değişmezlik: owner bile staff_leaves''e doğrudan INSERT edemez (grant seviyesinde)');                                          -- 23
select throws_ok(
  $$update staff_leaves set status = 'approved' where id = '38701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table staff_leaves',
  'değişmezlik: owner bile staff_leaves''i doğrudan UPDATE edemez (grant seviyesinde)');                                          -- 24
select throws_ok(
  $$delete from staff_leaves where id = '38701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table staff_leaves',
  'değişmezlik: owner bile staff_leaves''ten doğrudan DELETE edemez (grant seviyesinde)');                                        -- 25
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC: create_staff_leave / resolve_staff_leave — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- ── create_staff_leave ─────────────────────────────────────────────

-- (26) Y5-4b: "parent → yetkisiz" iddiası rol dışı üyelikle birlikte çıktı.

-- (27)-(29) Başarı: owner HERKES adına (staffB, hesapsız) açar.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare
  v_id uuid;
begin
  select public.create_staff_leave(
    '38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000002',
    'hastalik','2026-04-10','2026-04-12','Doktor raporu.'
  ) into v_id;
  if v_id is null then
    raise exception 'create_staff_leave uuid dönmedi';
  end if;
  perform set_config('pgtap.owner_leave_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.owner_leave_id', true) is not null,
  'RPC create_staff_leave: owner HERKES adına (staffB) başarıyla açar, uuid döner');                                               -- 27
select results_eq(
  format($$select staff_id, type, start_date, end_date, status from staff_leaves where id = %L$$,
    current_setting('pgtap.owner_leave_id')::uuid),
  $$values ('38601000-0000-0000-0000-000000000002'::uuid, 'hastalik'::text, '2026-04-10'::date, '2026-04-12'::date, 'pending'::text)$$,
  'create_staff_leave: yeni satır DOĞRU alanlarla + status=pending eklendi');                                                      -- 28
select ok(
  (select diff = jsonb_build_object('staff_id','38601000-0000-0000-0000-000000000002'::uuid,'type','hastalik','start_date','2026-04-10'::date,'end_date','2026-04-12'::date)
   from audit_log where organization_id='38101010-1010-1010-1010-101010101011'
     and action='staff_leave.created' and entity_id=current_setting('pgtap.owner_leave_id')::uuid),
  'create_staff_leave: audit_log staff_leave.created diff YALNIZ staff_id/type/tarihler taşır (NOT SIZMAZ)');                     -- 29
reset role;

-- (30)-(31) staffA'nın bekleyen talebi (F12 d) owner çağrısıyla açılır; (41)-(46)
-- o talebi sınar. Y5-4b: teacher'ın "KENDİ köprülü kaydı için de yetkisiz" iddiası
-- (30) rol dışı üyelikle birlikte çıktı.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare
  v_id uuid;
begin
  select public.create_staff_leave(
    '38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000001',
    'ucretsiz','2026-05-01','2026-05-03',null
  ) into v_id;
  if v_id is null then
    raise exception 'create_staff_leave uuid dönmedi';
  end if;
  perform set_config('pgtap.teacher_leave_id', v_id::text, false);
end;
$$;
-- Y5-3: talebi owner açtığı için requested_by owner'dır (önceden teacher).
select results_eq(
  format($$select status, requested_by from staff_leaves where id = %L$$, current_setting('pgtap.teacher_leave_id')::uuid),
  $$values ('pending'::text, 'aaaaaa38-0000-0000-0000-000000000001'::uuid)$$,
  'create_staff_leave: staffA''nın owner''ca açılan talebi status=pending + requested_by=owner');                                -- 31

reset role;

-- (32)-(33) Y5-4b: teacher rol-özel daraltma iddiaları rol dışı üyelikle birlikte çıktı.

-- (34)-(36) KAPI 3 (girdi) — owner A38 bağlamında.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.create_staff_leave('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000002','babil-izni','2026-07-01','2026-07-02',null)$$,
  'P0001', 'gecersiz_girdi',
  'RPC create_staff_leave: geçersiz type-slug gecersiz_girdi ile reddedilir');                                                     -- 34

select throws_ok(
  $$select public.create_staff_leave('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000002','yillik','2026-07-10','2026-07-05',null)$$,
  'P0001', 'gecersiz_girdi',
  'RPC create_staff_leave: end_date < start_date gecersiz_girdi ile reddedilir');                                                  -- 35

select throws_ok(
  format($$select public.create_staff_leave('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000002','yillik','2026-07-01','2026-07-02',%L)$$,
    repeat('a', 501)),
  'P0001', 'gecersiz_girdi',
  'RPC create_staff_leave: 501 karakterlik note gecersiz_girdi ile reddedilir');                                                   -- 36

-- (37) Guard: PASİF personel (staffE) için talep açılamaz → yetkisiz.
select throws_ok(
  $$select public.create_staff_leave('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000004','yillik','2026-07-01','2026-07-02',null)$$,
  'P0001', 'yetkisiz',
  'RPC create_staff_leave: PASİF personel (staffE) için yetkisiz düşer (staff aktif guard''ı)');                                  -- 37

-- (38) org-korelasyon: owner A38, org-B38'in personeli (staffD) için KENDİ
-- org'uyla talep açmaya çalışır → yetkisiz.
select throws_ok(
  $$select public.create_staff_leave('38101010-1010-1010-1010-101010101011','38601000-0000-0000-0000-000000000005','yillik','2026-07-01','2026-07-02',null)$$,
  'P0001', 'yetkisiz',
  'RPC create_staff_leave: owner A38, BAŞKA ORG''UN personeli (staffD) için yetkisiz (org-korelasyon)');                          -- 38
reset role;

-- ── resolve_staff_leave ────────────────────────────────────────────

-- (39)-(40) Y5-4b: teacher ve veli resolve reddi iddiaları rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (41) REDDE not zorunlu: p_approve=false + p_note=null → gecersiz_girdi.
select throws_ok(
  format($$select public.resolve_staff_leave('38101010-1010-1010-1010-101010101011',%L,false,null)$$,
    current_setting('pgtap.teacher_leave_id')::uuid),
  'P0001', 'gecersiz_girdi',
  'RPC resolve_staff_leave: REDDE (p_approve=false) not olmadan gecersiz_girdi ile reddedilir');                                   -- 41

-- (42) başarısız redde SONRASI: talep hâlâ pending.
select results_eq(
  format($$select status from staff_leaves where id = %L$$, current_setting('pgtap.teacher_leave_id')::uuid),
  $$values ('pending'::text)$$,
  'resolve_staff_leave: başarısız redde SONRASI talep hâlâ pending');                                                              -- 42

-- (43) Başarı: owner ONAYLAR (teacher'ın kendi talebi).
do $$
begin
  perform public.resolve_staff_leave(
    '38101010-1010-1010-1010-101010101011',
    current_setting('pgtap.teacher_leave_id')::uuid,
    true, 'Uygun görüldü.'
  );
end;
$$;
select ok(true, 'RPC resolve_staff_leave: owner başarıyla ONAYLAR (hata fırlatmadı)');                                             -- 43

-- (44) satır: status=approved + resolved_by/resolved_at dolduruldu.
select results_eq(
  format($$select status, resolved_by, (resolved_at is not null) from staff_leaves where id = %L$$,
    current_setting('pgtap.teacher_leave_id')::uuid),
  $$values ('approved'::text, 'aaaaaa38-0000-0000-0000-000000000001'::uuid, true)$$,
  'resolve_staff_leave: durum approved + resolved_by/resolved_at dolduruldu');                                                     -- 44

-- (45) audit_log satırı yazıldı (action=staff_leave.resolved, diff.status=
-- approved + resolution_note + staff_id).
select ok(
  (select diff = jsonb_build_object('status','approved','resolution_note','Uygun görüldü.','staff_id','38601000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id='38101010-1010-1010-1010-101010101011'
     and action='staff_leave.resolved' and entity_id=current_setting('pgtap.teacher_leave_id')::uuid),
  'resolve_staff_leave: audit_log staff_leave.resolved diff status/resolution_note/staff_id taşır');                              -- 45

-- (46) durum-makinesi: ÇÖZÜLMÜŞ talep tekrar resolve edilirse gecersiz_durum.
select throws_ok(
  format($$select public.resolve_staff_leave('38101010-1010-1010-1010-101010101011',%L,true,null)$$,
    current_setting('pgtap.teacher_leave_id')::uuid),
  'P0001', 'gecersiz_durum',
  'RPC resolve_staff_leave: zaten ÇÖZÜLMÜŞ talep tekrar resolve edilemez (gecersiz_durum)');                                       -- 46
reset role;

-- (47) org-B izolasyon: owner B38, org-A38'in talebini (owner_leave_id)
-- KENDİ org'uyla resolve etmeye çalışır → gecersiz_girdi (satır bulunamaz).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd38-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  format($$select public.resolve_staff_leave('38101010-1010-1010-1010-101010101012',%L,true,null)$$,
    current_setting('pgtap.owner_leave_id')::uuid),
  'P0001', 'gecersiz_girdi',
  'RPC resolve_staff_leave: owner B38, org-A38''in talebini KENDİ org''uyla resolve edemez (çapraz-kiracı izolasyon)');           -- 47
reset role;

-- (48)-(49) REDDET yolu: owner org-A38'in başka bir bekleyen talebini
-- (owner_leave_id) not İLE reddeder.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa38-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.resolve_staff_leave('38101010-1010-1010-1010-101010101011',%L,false,'Uygun tarih değil.')$$,
    current_setting('pgtap.owner_leave_id')::uuid),
  'RPC resolve_staff_leave: owner başarıyla REDDEDER (not ile, hata fırlatmadı)');                                                 -- 48
select results_eq(
  format($$select status, resolution_note from staff_leaves where id = %L$$, current_setting('pgtap.owner_leave_id')::uuid),
  $$values ('rejected'::text, 'Uygun tarih değil.'::text)$$,
  'resolve_staff_leave: REDDET sonrası status=rejected + resolution_note dolu');                                                   -- 49
reset role;

select * from finish();
rollback;
