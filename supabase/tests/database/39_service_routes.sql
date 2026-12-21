-- Dalga 4 (operasyon) Görev 6 — service_routes + save_service_route/
-- delete_service_route/assign_child_route testleri. Kaynak: .superpowers/sdd/
-- 2026-08-06-dalga-4-operasyon/gorev-6-brief.md (Görev 6 Adım 2, assert
-- listesi AYNEN) + iskelet: 37_staff_members.sql/38_staff_leaves.sql (iki-org
-- + rol-daraltmalı RLS + FOR UPDATE akışı emsali) + 36_child_contacts.sql
-- (veli child-bazlı RLS id-eşitliği kalıbı).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/39_service_routes.sql"
-- (son dosya 38_staff_leaves.sql idi).

begin;
create extension if not exists pgtap with schema extensions;
-- Y5-2: 56→52 — veli rota görünürlüğü (17) ve get_child_route_info (54-56)
-- iddiaları kalktı (service_routes veli politikası ve işlev düştü); sondaki
-- numara yorumları eski numaraları korur.
select plan(47); -- Y5-3: 52→52 — "teacher org-A39'ün ÜÇ rotasını görür" (16) "GÖREMEZ"e çevrildi (service_routes_teacher_select düştü) · Y5-4b: 52→47 — teacher A39 ve veli A39'un beş iddiası (16, 23, 24, 38, 44) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A39: owner (Y5-4b: teacher ve parent fikstürü çıktı).
-- Org B39: owner (izolasyon hedefi) — kendi personeli/rotası/çocuğu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa39-0000-0000-0000-000000000001','authenticated','authenticated','owner-a39@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd39-0000-0000-0000-000000000001','authenticated','authenticated','owner-b39@test.local', now());

insert into organizations (id, name, slug) values
  ('39101010-1010-1010-1010-101010101011','Okul A39','okul-a39-test'),
  ('39101010-1010-1010-1010-101010101012','Okul B39','okul-b39-test');

insert into organization_members (organization_id, user_id, role) values
  ('39101010-1010-1010-1010-101010101011','aaaaaa39-0000-0000-0000-000000000001','owner'),
  ('39101010-1010-1010-1010-101010101012','dddddd39-0000-0000-0000-000000000001','owner');

-- staff_members fixture (doğrudan-insert, superuser, RLS bypass) — G34 Görev
-- D3 (F16) öncesi bu satırlar "şoför-rol guard'ı" (staff_members üzerinden,
-- role='servis') testlerinin hedefiydi; o guard SÖKÜLDÜ (eski driver_staff_id
-- köprüsüyle birlikte — coverage'ı ARTIK 55_driver_rpc.sql/56_driver_rota.sql
-- taşıyor, `drivers` tablosu üzerinden). Sofor39 Bir AŞAĞIDA yeni `drivers`
-- satırının staff_id'si olarak KALIR (organik köprü — backfill emsali);
-- Sofor39 Iki/Asci39 Uc/Sofor39 Dort artık kullanılmıyor ama kaldırılmadı
-- (KAPSAM DIŞI temizlik, zarasız fikstür fazlalığı).
insert into staff_members (id, organization_id, name, role, default_shift, active) values
  ('39601000-0000-0000-0000-000000000001','39101010-1010-1010-1010-101010101011','Sofor39 Bir','servis','tam-gun',true),
  ('39601000-0000-0000-0000-000000000002','39101010-1010-1010-1010-101010101011','Sofor39 Iki','servis','tam-gun',false),
  ('39601000-0000-0000-0000-000000000003','39101010-1010-1010-1010-101010101011','Asci39 Uc','asci','tam-gun',true),
  ('39601000-0000-0000-0000-000000000004','39101010-1010-1010-1010-101010101012','Sofor39 Dort','servis','tam-gun',true)
on conflict (id) do nothing;

-- drivers fixture (G34 Görev D3 eki) — driverA39: org A39'un TEK şoförü,
-- Sofor39 Bir'e staff_id ile bağlı (organik köprü). location_id AÇIKÇA
-- VERİLMEZ — org'un otomatik "Merkez" lokasyonu (S1 trigger'ı, 20260812100000)
-- TEK aktif lokasyon olduğundan `set_location_default` trigger'ı doldurur.
insert into drivers (id, organization_id, staff_id, name, status) values
  ('39602000-0000-0000-0000-000000000001','39101010-1010-1010-1010-101010101011','39601000-0000-0000-0000-000000000001','Sofor39 Bir','active')
on conflict (id) do nothing;

-- service_routes fixture (doğrudan-insert) — RLS/yapı testleri + delete/
-- assign hedefleri için: routeA1 (org A, AKTİF, driverA39'a köprülü —
-- çocuk1 buna atanmış), routeA2Inactive (org A, PASİF — "org'un diğer
-- rotası" + "pasif rotaya atama" testleri), routeB (org B, AKTİF —
-- çapraz-kiracı hedefi), routeAToDelete (org A, AKTİF — delete_service_route
-- atomik-null testi, çocuk4 buna atanmış). G34 Görev D3 (F16) — köprü artık
-- `driver_id` (eski `driver_staff_id` kolonu SİLİNDİ).
insert into service_routes (id, organization_id, name, plate, driver_id, phone, capacity, active) values
  ('39801000-0000-0000-0000-000000000001','39101010-1010-1010-1010-101010101011','RotaA39 Bir','34A001','39602000-0000-0000-0000-000000000001','05551110001',10,true),
  ('39801000-0000-0000-0000-000000000002','39101010-1010-1010-1010-101010101011','RotaA39 Iki',null,null,null,null,false),
  ('39801000-0000-0000-0000-000000000003','39101010-1010-1010-1010-101010101012','RotaB39 Bir',null,null,null,null,true),
  ('39801000-0000-0000-0000-000000000004','39101010-1010-1010-1010-101010101011','RotaA39 Silinecek',null,null,null,null,true)
on conflict (id) do nothing;

-- children fixture: çocuk1 (org A, routeA1'e atanmış), çocuk2 (org A, atanmamış
-- — assign RPC pozitif hedefi), çocuk3 (org B, çapraz-kiracı hedefi), çocuk4
-- (org A, routeAToDelete'e atanmış — atomik-null hedefi).
insert into children (id, organization_id, first_name, last_name, birth_date, service_route_id) values
  ('39401000-0000-0000-0000-000000000001','39101010-1010-1010-1010-101010101011','Cocuk39','Bir','2023-01-01','39801000-0000-0000-0000-000000000001'),
  ('39401000-0000-0000-0000-000000000002','39101010-1010-1010-1010-101010101011','Cocuk39','Iki','2023-02-02',null),
  ('39401000-0000-0000-0000-000000000003','39101010-1010-1010-1010-101010101012','Cocuk39','Uc','2023-03-03',null),
  ('39401000-0000-0000-0000-000000000004','39101010-1010-1010-1010-101010101011','Cocuk39','Dort','2023-04-04','39801000-0000-0000-0000-000000000004');

insert into guardians (id, organization_id, full_name, phone) values
  ('39501000-0000-0000-0000-000000000001','39101010-1010-1010-1010-101010101011','Veli39 Bir','05553900001');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000001','39501000-0000-0000-0000-000000000001','anne',true);

-- ════════════════════════════════════════════════════════════════════
-- (1)-(11) Yapı: tablo + RLS açık + anahtar kolonlar (+ children köprüsü).
-- ════════════════════════════════════════════════════════════════════
select has_table('public','service_routes','service_routes tablosu var');                                                        -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='service_routes'),
  true, 'service_routes RLS açık');                                                                                               -- 2
select has_column('public','service_routes','organization_id','organization_id kolonu var');                                     -- 3
select has_column('public','service_routes','name','name kolonu var');                                                           -- 4
select has_column('public','service_routes','plate','plate kolonu var');                                                         -- 5
select has_column('public','service_routes','driver_id','driver_id kolonu var (G34 D3 sonrasi tek koprü)');                       -- 6
select has_column('public','service_routes','phone','phone kolonu var');                                                         -- 7
select has_column('public','service_routes','capacity','capacity kolonu var');                                                   -- 8
select has_column('public','service_routes','active','active kolonu var');                                                       -- 9
select has_column('public','service_routes','created_at','created_at kolonu var');                                               -- 10
select has_column('public','children','service_route_id','children.service_route_id köprü kolonu var');                          -- 11

-- ════════════════════════════════════════════════════════════════════
-- (12)-(13) CHECK kısıtı: capacity > 0 (0 ve negatif reddedilir).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into service_routes (organization_id, name, capacity)
    values ('39101010-1010-1010-1010-101010101011','Test Rota',0)$$,
  '23514', null, 'check: capacity=0 (service_routes_capacity_check) reddedilir');                                                 -- 12
select throws_ok(
  $$insert into service_routes (organization_id, name, capacity)
    values ('39101010-1010-1010-1010-101010101011','Test Rota',-5)$$,
  '23514', null, 'check: negatif capacity (service_routes_capacity_check) reddedilir');                                           -- 13

-- ════════════════════════════════════════════════════════════════════
-- (14)-(19) RLS SELECT.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa39-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from service_routes where organization_id='39101010-1010-1010-1010-101010101011'$$,
  array[3], 'RLS: owner org-A39''ün ÜÇ rotasını da görür');                                                                       -- 14
select results_eq(
  $$select count(*)::int from service_routes where organization_id='39101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A39, org-B39''in rotasını GÖRMEZ');                                                                   -- 15
reset role;

-- (16) Y5-4b: teacher görünürlük iddiası rol dışı üyelikle birlikte çıktı.

-- Y5-2: (17) "veli kendi çocuğunun rotasını görür" iddiası kalktı (veli
-- politikası düştü).

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd39-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from service_routes where organization_id='39101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B39 kendi org''unun rotasını görür (simetri)');                                                           -- 18
select results_eq(
  $$select count(*)::int from service_routes where organization_id='39101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B39 org-A39''ün rotalarını GÖRMEZ (çapraz-kiracı izolasyon)');                                            -- 19
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (20)-(22) Değişmezlik: yazma yolu yalnız RPC'ler.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa39-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into service_routes (organization_id, name) values ('39101010-1010-1010-1010-101010101011','Test')$$,
  '42501', 'permission denied for table service_routes',
  'değişmezlik: owner bile service_routes''e doğrudan INSERT edemez (grant seviyesinde)');                                       -- 20
select throws_ok(
  $$update service_routes set active = false where id = '39801000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table service_routes',
  'değişmezlik: owner bile service_routes''i doğrudan UPDATE edemez (grant seviyesinde)');                                       -- 21
select throws_ok(
  $$delete from service_routes where id = '39801000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table service_routes',
  'değişmezlik: owner bile service_routes''ten doğrudan DELETE edemez (grant seviyesinde)');                                     -- 22
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC'ler — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- ── save_service_route ─────────────────────────────────────────────

-- (23)-(24) Y5-4b: teacher ve veli rol kapısı iddiaları rol dışı üyelikle birlikte çıktı.

-- (25)-(33) KAPI 3 (girdi) + şoför-rol guard'ı — owner A39 bağlamında.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa39-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_service_route('39101010-1010-1010-1010-101010101011', null, '{"name":"","active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: boş ad gecersiz_girdi ile reddedilir');                                                                -- 25

select throws_ok(
  format($$select public.save_service_route('39101010-1010-1010-1010-101010101011', null, jsonb_build_object('name', %L, 'active', true))$$,
    repeat('a', 121)),
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: 121 karakterlik ad gecersiz_girdi ile reddedilir');                                                    -- 26

select throws_ok(
  format($$select public.save_service_route('39101010-1010-1010-1010-101010101011', null, jsonb_build_object('name', 'Test Hat', 'plate', %L, 'active', true))$$,
    repeat('a', 21)),
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: 21 karakterlik plaka gecersiz_girdi ile reddedilir');                                                  -- 27

select throws_ok(
  $$select public.save_service_route('39101010-1010-1010-1010-101010101011', null, '{"name":"Test Hat","phone":"abc-gecersiz","active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: geçersiz telefon biçimi gecersiz_girdi ile reddedilir');                                               -- 28

select throws_ok(
  $$select public.save_service_route('39101010-1010-1010-1010-101010101011', null, '{"name":"Test Hat","capacity":0,"active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: capacity=0 gecersiz_girdi ile reddedilir');                                                            -- 29

select throws_ok(
  $$select public.save_service_route('39101010-1010-1010-1010-101010101011', null, '{"name":"Test Hat"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: active eksik gecersiz_girdi ile reddedilir');                                                          -- 30

-- G34 Görev D3 (F16) — eski "Şoför-rol guard'ı" testleri (driverStaffId,
-- staff_members role='servis' üzerinden) BURADA SÖKÜLDÜ, eski köprüyle
-- birlikte. YENİ `driverId` guard'ı (org-korelasyon/pasif/erişilemeyen-
-- lokasyon) 55_driver_rpc.sql/56_driver_rota.sql'de KAPSAMLICA test edilir
-- (bu dosya driver guard'ını YİNELEMEZ).

-- (31) Başarı: owner YENİ rota kaydeder (driverA39'a köprülü, `driverId`
-- ile) — uuid döner.
do $$
declare
  v_id uuid;
begin
  select public.save_service_route(
    '39101010-1010-1010-1010-101010101011', null,
    '{"name":"Yeni Rota Otuzdokuz","plate":"34Y001","driverId":"39602000-0000-0000-0000-000000000001","phone":"05551119999","capacity":15,"active":true}'::jsonb
  ) into v_id;
  if v_id is null then
    raise exception 'save_service_route uuid dönmedi';
  end if;
  perform set_config('pgtap.new_route_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.new_route_id', true) is not null,
  'RPC save_service_route: owner başarıyla YENİ rota kaydeder, uuid döner');                                                      -- 31

-- (32) yeni satır DOĞRU alanlarla eklendi (driver_id — G34 D3 sonrası TEK
-- köprü).
select results_eq(
  format($$select name, plate, driver_id, phone, capacity, active from service_routes where id = %L$$,
    current_setting('pgtap.new_route_id')::uuid),
  $$values ('Yeni Rota Otuzdokuz'::text, '34Y001'::text, '39602000-0000-0000-0000-000000000001'::uuid, '05551119999'::text, 15, true)$$,
  'save_service_route: yeni satır DOĞRU alanlarla eklendi');                                                                      -- 32

-- (33) audit_log 'service_route.saved' diff YALNIZ route_id+active+driver_id
-- (ad/plaka/telefon SIZMAZ — TASARIM KARARI 4; G34 D3 sonrası eski
-- driver_staff_id anahtarı diff'ten KALKTI, driver_id KOŞULLUDUR — burada
-- `driverId` gönderildiği için diff'te VAR).
select ok(
  (select diff = jsonb_build_object('route_id', current_setting('pgtap.new_route_id')::uuid, 'active', true,
                                     'driver_id', '39602000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id='39101010-1010-1010-1010-101010101011'
     and action='service_route.saved' and entity_id=current_setting('pgtap.new_route_id')::uuid),
  'save_service_route: audit_log service_route.saved diff YALNIZ route_id/active/driver_id taşır (ad/plaka/telefon SIZMAZ)'); -- 33

-- (34) Başarı: owner MEVCUT rotayı (routeAToDelete) günceller — ad değişir,
-- pasifleştirilir (delete_service_route testleri bu güncellenmiş satırı kullanır).
select lives_ok(
  $$select public.save_service_route('39101010-1010-1010-1010-101010101011', '39801000-0000-0000-0000-000000000004',
    '{"name":"RotaA39 Silinecek Guncel","active":false}'::jsonb)$$,
  'RPC save_service_route: owner MEVCUT rotayı başarıyla günceller (hata fırlatmadı)');                                           -- 34

-- (35) REGRESYON KİLİDİ (Opus fix turu 1, I1) — `driverId` anahtarı HİÇ
-- GÖNDERİLMEDİĞİNDE audit diff'te `driver_id` anahtarı da YOK (v_has_driver_
-- key=false → jsonb_build_object'e katılmıyor, 20260827160000:247-249). Bu
-- satır olmadan söküm sonrası HİÇBİR test bu dalı kanıtlamıyordu (paketteki
-- diğer üç service_route.saved diff assert'i — 39:33 + 56_driver_rota:36/43'te
-- (REVİZYON 2026-08-24, G34 D4: eski "33/36/43" tek-dosya referansıydı,
-- artık iki dosyaya yayılmış durumu yansıtır) — HEPSİ driverId GÖNDERİYOR.
select ok(
  (select diff = jsonb_build_object('route_id', '39801000-0000-0000-0000-000000000004'::uuid, 'active', false)
   from audit_log where organization_id='39101010-1010-1010-1010-101010101011'
     and action='service_route.saved' and entity_id='39801000-0000-0000-0000-000000000004'),
  'save_service_route: driverId GONDERILMEDIGINDE audit diff YALNIZ route_id/active tasir (driver_id anahtari YOK)');             -- 35

-- (36) satır güncellendi (name/active).
select results_eq(
  $$select name, active from service_routes where id = '39801000-0000-0000-0000-000000000004'$$,
  $$values ('RotaA39 Silinecek Guncel'::text, false)$$,
  'save_service_route: MEVCUT satır DOĞRU güncellendi (name/active)');                                                            -- 36

-- (37) org-korelasyon: owner B39, org-A39'un rotasını (routeA1) KENDİ org'uyla
-- güncellemeye çalışır → gecersiz_girdi.
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd39-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_service_route('39101010-1010-1010-1010-101010101012', '39801000-0000-0000-0000-000000000001',
    '{"name":"Ele Gecirme","active":true}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_service_route: owner B39, org-A39''un rotasını KENDİ org''uyla güncelleyemez (çapraz-kiracı izolasyon)');             -- 37
reset role;

-- ── delete_service_route ───────────────────────────────────────────

-- (38) Y5-4b: teacher rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

-- (39) org-korelasyon: owner B39, org-A39'un rotasını KENDİ org'uyla silmeye
-- çalışır → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd39-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_service_route('39101010-1010-1010-1010-101010101012','39801000-0000-0000-0000-000000000004')$$,
  'P0001', 'gecersiz_girdi',
  'RPC delete_service_route: owner B39, org-A39''un rotasını KENDİ org''uyla silemez (çapraz-kiracı izolasyon)');                 -- 39
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa39-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (40) Başarı: owner routeAToDelete'i siler (çocuk4 buna atanmıştı).
select lives_ok(
  $$select public.delete_service_route('39101010-1010-1010-1010-101010101011','39801000-0000-0000-0000-000000000004')$$,
  'RPC delete_service_route: owner başarıyla siler (hata fırlatmadı)');                                                           -- 40
-- (41) satır GERÇEKTEN silindi.
select results_eq(
  $$select count(*)::int from service_routes where id = '39801000-0000-0000-0000-000000000004'$$,
  array[0], 'delete_service_route: satır GERÇEKTEN silindi (count=0)');                                                           -- 41
-- (42) ATOMİK: çocuk4'ün service_route_id'si NULL'landı (İlkadım çağırana
-- bırakırdı — belgeli iyileştirme, AYNI transaction'da).
select results_eq(
  $$select (service_route_id is null) from children where id = '39401000-0000-0000-0000-000000000004'$$,
  $$values (true)$$,
  'delete_service_route: ATOMİK — çocuk4''ün service_route_id''si AYNI transaction''da NULL''landı');                             -- 42
-- (43) audit_log 'service_route.deleted' diff YALNIZ route_id.
select ok(
  (select diff = jsonb_build_object('route_id', '39801000-0000-0000-0000-000000000004'::uuid)
   from audit_log where organization_id='39101010-1010-1010-1010-101010101011'
     and action='service_route.deleted' and entity_id='39801000-0000-0000-0000-000000000004'),
  'delete_service_route: audit_log service_route.deleted diff YALNIZ route_id taşır');                                            -- 43
reset role;

-- ── assign_child_route ─────────────────────────────────────────────

-- (44) Y5-4b: teacher rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa39-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (45) org-korelasyon (çocuk): owner A39, org-B39'un çocuğu (çocuk3) için
-- KENDİ org'uyla atama yapmaya çalışır → yetkisiz.
select throws_ok(
  $$select public.assign_child_route('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000003','39801000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz',
  'RPC assign_child_route: owner A39, BAŞKA ORG''UN çocuğu (çocuk3) için yetkisiz (org-korelasyon)');                             -- 45
-- (46) org-korelasyon (rota): owner A39, çocuk2'yi org-B39'un rotasına
-- (routeB) KENDİ org'uyla atamaya çalışır → gecersiz_girdi.
select throws_ok(
  $$select public.assign_child_route('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000002','39801000-0000-0000-0000-000000000003')$$,
  'P0001', 'gecersiz_girdi',
  'RPC assign_child_route: owner A39, BAŞKA ORG''UN rotasına (routeB) atayamaz, gecersiz_girdi (org-korelasyon)');                -- 46
-- (47) PASİF rotaya atama: çocuk2, routeA2Inactive'e atanmaya çalışılır →
-- gecersiz_durum (brief AYNEN — kapasite kontrolü YOK, yalnız aktiflik).
select throws_ok(
  $$select public.assign_child_route('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000002','39801000-0000-0000-0000-000000000002')$$,
  'P0001', 'gecersiz_durum',
  'RPC assign_child_route: PASİF rotaya atama gecersiz_durum ile reddedilir');                                                    -- 47
-- (48) Başarı: owner çocuk2'yi routeA1'e atar.
select lives_ok(
  $$select public.assign_child_route('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000002','39801000-0000-0000-0000-000000000001')$$,
  'RPC assign_child_route: owner başarıyla çocuk2''yi routeA1''e atar (hata fırlatmadı)');                                        -- 48
-- (49) satır: çocuk2.service_route_id = routeA1.
select results_eq(
  $$select service_route_id from children where id = '39401000-0000-0000-0000-000000000002'$$,
  $$values ('39801000-0000-0000-0000-000000000001'::uuid)$$,
  'assign_child_route: çocuk2''nin service_route_id''si routeA1 olarak güncellendi');                                             -- 49
-- (50) audit_log 'service_route.child_assigned' diff YALNIZ child_id+route_id
-- (ad/plaka GİRMEZ — brief AYNEN).
select ok(
  (select diff = jsonb_build_object('child_id', '39401000-0000-0000-0000-000000000002'::uuid,
                                     'route_id', '39801000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id='39101010-1010-1010-1010-101010101011'
     and action='service_route.child_assigned' and entity_id='39401000-0000-0000-0000-000000000002'
     and diff->>'route_id' = '39801000-0000-0000-0000-000000000001'),
  'assign_child_route: audit_log service_route.child_assigned diff YALNIZ child_id/route_id taşır (ad/plaka GİRMEZ)');            -- 50
-- (51) Başarı: owner çocuk2'yi ÇIKARIR (p_route=null).
select lives_ok(
  $$select public.assign_child_route('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000002')$$,
  'RPC assign_child_route: owner başarıyla çocuk2''yi rotadan ÇIKARIR (p_route=null, hata fırlatmadı)');                          -- 51
-- (52) satır: çocuk2.service_route_id = null.
select results_eq(
  $$select (service_route_id is null) from children where id = '39401000-0000-0000-0000-000000000002'$$,
  $$values (true)$$,
  'assign_child_route: çocuk2''nin service_route_id''si ÇIKARMA sonrası NULL');                                                   -- 52
-- (53) audit_log ÇIKARMA olayı da yazıldı (diff.route_id = null — İKİNCİ
-- satır, birinci (50) route_id=routeA1'di; filtre diff->>'route_id' is null
-- ile bu ÇIKARMA satırını tekil olarak hedefler).
select ok(
  (select diff = jsonb_build_object('child_id', '39401000-0000-0000-0000-000000000002'::uuid, 'route_id', null::uuid)
   from audit_log where organization_id='39101010-1010-1010-1010-101010101011'
     and action='service_route.child_assigned' and entity_id='39401000-0000-0000-0000-000000000002'
     and diff->>'route_id' is null),
  'assign_child_route: ÇIKARMA olayı da service_route.child_assigned ile audit''lenir (diff.route_id=null)');                     -- 53
reset role;

-- Y5-2: get_child_route_info (veli Servis kartı RPC'si) işleviyle birlikte
-- (54)-(56) iddiaları kalktı.

select * from finish();
rollback;
