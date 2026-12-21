begin;
create extension if not exists pgtap with schema extensions;
-- Y5-3 (20261209100000): plan(29) → plan(59). role_can'de 'teacher' 8 anahtardan,
-- 'accounting' 4 anahtardan çıktı, member.invite satırı silindi (F6). Eski üç "geçer"
-- iddiası (teacher org.staff, accounting fees.manage, accounting children.finance)
-- "GEÇEMEZ"e çevrildi; silinen member.invite için "bilinmeyen anahtar reddedilir" iddiası (+1),
-- gövdedeki anahtar listesinin aşağıdaki matrisle birebir aynı olduğu iddiası (+1) ve
-- gövdedeki 28 anahtarın her biri için beş rollük tam matris iddiası (+28) eklendi.
select plan(59);

-- Fonksiyon var ve doğru imzada
select has_function('public','role_can', array['text','text'], 'role_can(text,text) var');

-- Örneklem doğrulama (tam matris fikstürü — permissions-bekci.test.ts ile senkron)
select is(public.role_can('owner','fees.manage'),  true,  'owner fees.manage geçer');
select is(public.role_can('teacher','fees.manage'), false, 'teacher fees.manage GEÇEMEZ');
select is(public.role_can('teacher','org.staff'),  false, 'teacher org.staff GEÇEMEZ (Y5-3)');
select is(public.role_can('parent','org.staff'),   false, 'parent org.staff GEÇEMEZ');
select is(public.role_can('parent','child.view'), false, 'child.view KALDIRILDI (G58) — bilinmeyen anahtar fail-closed');
select is(public.role_can('owner','assistant.use'), false, 'assistant.use KALDIRILDI (Y3-5a) — bilinmeyen anahtar fail-closed');
select is(public.role_can('owner','olmayan.anahtar'), false, 'bilinmeyen anahtar FALSE (fail-closed)');

-- G03 Faz 2 Görev 8 — accounting (Muhasebe) rolü matrisi (spec §3 pozitif liste)
select is(public.role_can('accounting','fees.manage'),    false, 'accounting fees.manage GEÇEMEZ (Y5-3)');
select is(public.role_can('accounting','org.admin'),       false, 'accounting org.admin GEÇEMEZ (pozitif liste dışı)');
select is(public.role_can('accounting','health.manage'),   false, 'accounting health.manage GEÇEMEZ (pozitif liste dışı)');
select is(public.role_can('accounting','children.finance'), false, 'accounting children.finance GEÇEMEZ (Y5-3)');

-- G20 Faz 1 — locations.manage (çok lokasyonlu yapı; @shared/permissions ile senkron)
select is(public.role_can('owner','locations.manage'),      true,  'owner locations.manage geçer');
select is(public.role_can('admin','locations.manage'),      true,  'admin locations.manage geçer');
select is(public.role_can('teacher','locations.manage'),    false, 'teacher locations.manage GEÇEMEZ');
select is(public.role_can('accounting','locations.manage'), false, 'accounting locations.manage GEÇEMEZ');

-- G24 Faz 1 — attendance.alerts (devamsızlık uyarı ekranı; @shared/permissions ile senkron)
select is(public.role_can('owner','attendance.alerts'),      true,  'owner attendance.alerts geçer');
select is(public.role_can('admin','attendance.alerts'),      true,  'admin attendance.alerts geçer');
select is(public.role_can('teacher','attendance.alerts'),    false, 'teacher attendance.alerts GEÇEMEZ');
select is(public.role_can('accounting','attendance.alerts'), false, 'accounting attendance.alerts GEÇEMEZ');

-- G55 Dalga 4 — org.privacy owner+admin; org.audit YALNIZ owner (KARAR-019/022)
select is(public.role_can('admin','org.privacy'),    true,  'admin org.privacy geçer — G55 KARAR-019');
select is(public.role_can('teacher','org.privacy'),  false,  'teacher org.privacy GEÇEMEZ');
select is(public.role_can('owner','org.audit'),       true,  'owner org.audit geçer');
select is(public.role_can('admin','org.audit'),      false,  'admin org.audit GEÇEMEZ (denetim izi yalnız owner — G55 KARAR-022)');
select is(public.role_can('accounting','org.audit'), false,  'accounting org.audit GEÇEMEZ');

-- G87 — analytics.view (yeni izin: /reports/analytics + Duyurular Analitik sekmesi)
select is(public.role_can('owner','analytics.view'),      true,  'owner analytics.view geçer');
select is(public.role_can('admin','analytics.view'),      true,  'admin analytics.view geçer');
select is(public.role_can('teacher','analytics.view'),    false, 'teacher analytics.view GEÇEMEZ');
select is(public.role_can('parent','analytics.view'),     false, 'parent analytics.view GEÇEMEZ');

-- Y5-3 (20261209100000) — member.invite satırı silindi: bilinmeyen anahtar, hiçbir rol geçemez
select is(
  array(select public.role_can(r, 'member.invite')
        from unnest(array['owner','admin','teacher','accounting','parent']) with ordinality as t(r, n) order by n),
  array[false,false,false,false,false],
  'member.invite KALDIRILDI (Y5-3) — bilinmeyen anahtar, beş rolün hiçbiri geçemez (fail-closed)');

-- Y5-3 — tam matris. Önce gövdedeki anahtar listesi aşağıdaki matrisle birebir aynı
-- (gövdeye yeni anahtar eklenirse ya da biri silinirse bu iddia kırmızıya döner).
select set_eq(
  $$select (regexp_matches(pg_get_functiondef('public.role_can(text,text)'::regprocedure),
                           'when ''([a-z.]+)''', 'g'))[1]$$,
  $$values ('org.settings'),('org.privacy'),('org.audit'),('child.create'),('class.manage'),
           ('attendance.take'),('attendance.history'),('report.write'),('announcement.publish'),
           ('fees.manage'),('lottery.manage'),('calendar.manage'),('health.manage'),
           ('documents.manage'),('absence.resolve'),('contacts.approve'),('staff.manage'),
           ('leave.manage'),('transport.manage'),('expense.manage'),('reminders.use'),
           ('org.admin'),('org.staff'),('children.finance'),('locations.manage'),
           ('bulletin.write'),('attendance.alerts'),('analytics.view')$$,
  'role_can gövdesindeki anahtar listesi tam matrisle birebir aynı (28 anahtar; member.invite yok)');

-- Her anahtar için sıra (owner, admin, teacher, accounting, parent): kurucu ve yönetici
-- geçer (org.audit YALNIZ owner — G55 KARAR-022); öğretmen, muhasebe ve veli GEÇEMEZ.
select is(
  array(select public.role_can(r, m.k)
        from unnest(array['owner','admin','teacher','accounting','parent']) with ordinality as t(r, n) order by n),
  case when m.k = 'org.audit' then array[true,false,false,false,false]
       else array[true,true,false,false,false] end,
  'tam matris ' || m.k || ': owner geçer, admin '
    || case when m.k = 'org.audit' then 'GEÇEMEZ' else 'geçer' end
    || '; teacher / accounting / parent GEÇEMEZ')
from (values ('org.settings'),('org.privacy'),('org.audit'),('child.create'),('class.manage'),
             ('attendance.take'),('attendance.history'),('report.write'),('announcement.publish'),
             ('fees.manage'),('lottery.manage'),('calendar.manage'),('health.manage'),
             ('documents.manage'),('absence.resolve'),('contacts.approve'),('staff.manage'),
             ('leave.manage'),('transport.manage'),('expense.manage'),('reminders.use'),
             ('org.admin'),('org.staff'),('children.finance'),('locations.manage'),
             ('bulletin.write'),('attendance.alerts'),('analytics.view')) as m(k)
order by m.k;

select * from finish();
rollback;
