-- G85 Dalga B — 124_g85_import_staff.sql. Görev kartı adım 4. Kalıp:
-- 112_g64_import_children.sql (fikstür + JWT rol geçişi + ordinality
-- ordinality kalıbı). throws_ok 4-argümanlı (sql, 'P0001', mesaj, açıklama).
-- UUID öneki '1240'. (1)-(16) için tek org yeterli (hiçbiri org-izolasyonu
-- ölçmüyor — 91_g39/112_g64 emsalinin aksine burada ikinci bir okul
-- fikstür bütçesini gereksiz büyütürdü). (17)-(18) G114 Koşu D (C15 / KK17):
-- import_staff'ın isteğe bağlı location_id girdisi — ikinci bir okul, onun kampüsü ve
-- O'ya ikinci bir aktif kampüs (L2) bu iki iddia için mevcut 16 iddiadan SONRA eklenir
-- (önce eklenseydi (11) iki aktif kampüste damgasız yazıp NOT NULL'a düşerdi).
-- Migration: supabase/migrations/20261020130000_g114_import_staff_kampus.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17); -- Y5-4b: 18→17 — 2 (teacher yetkisiz) iddiası ve teacher üyeliği kalktı

reset role;
select set_config('request.jwt.claims', '', true);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1240-0000-0000-0000-000000000001','authenticated','authenticated','o-124@test.local', now());

insert into organizations (id, name, slug) values
  ('12400000-0000-0000-0000-000000000001','Okul 124','okul-124-test');

insert into organization_members (organization_id, user_id, role) values
  ('12400000-0000-0000-0000-000000000001','aaaa1240-0000-0000-0000-000000000001','owner');

-- Mevcut personel — (9) zaten_kayitli assert'inin hedefi. Telefon +90 ile
-- yazılır; test satırındaki '0500 111 22 00' farklı biçimde ama AYNI son
-- 10 rakama normalize olur (son-10-rakam kuralı).
insert into staff_members (id, organization_id, name, role, phone, email, default_shift, active) values
  ('cccc1240-0000-0000-0000-000000000001','12400000-0000-0000-0000-000000000001','Ayşe Var','ogretmen','+905001112200',null,'sabah', true);

-- Geçici yardımcılar (yalnız bu transaction).
create function pg_temp.g124_satir(ad text, rol text, telefon text, eposta text, vardiya text) returns jsonb
language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object('ad', ad, 'rol', rol, 'telefon', telefon, 'eposta', eposta, 'vardiya', vardiya)) $$;
create function pg_temp.g124_p(org uuid, dry boolean, satirlar jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'dry_run', dry, 'rows', satirlar) $$;
create function pg_temp.g124_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
-- pg_temp fonksiyonları `authenticated` rolünde de çağrılır; 'permission denied for function g124_*' görülürse
-- burada `grant execute on function pg_temp.g124_satir(text,text,text,text,text), pg_temp.g124_p(uuid,boolean,jsonb),
-- pg_temp.g124_jwt(uuid) to authenticated;` eklenir (G40 toptan revoke public şemasına özgü, pg_temp'e dokunmaz).

-- 1) has_function
select has_function('public', 'import_staff', array['jsonb'], 'import_staff var'); -- 1

-- 2) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- Owner dry_run: 3 satır — (A) 'Öğretmen' ETİKETİ ile yeni, (B) mevcut
-- Ayşe Var ile eşleşen zaten_kayitli, (C) tanımsız rol ile hata.
set local role authenticated; select pg_temp.g124_jwt('aaaa1240-0000-0000-0000-000000000001');

-- 3) dry_run özet sayaçları: yeni:atlanan:hatali = 1:1:1
select is(
  (select (r->>'yeni') || ':' || (r->>'atlanan') || ':' || (r->>'hatali')
     from public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', true,
       jsonb_build_array(
         pg_temp.g124_satir('Kemal Sonnet','Öğretmen','05001112201',null,null),
         pg_temp.g124_satir('AYŞE   VAR','ogretmen','0500 111 22 00',null,null),
         pg_temp.g124_satir('Zeynep Yanlis','Bakıcı','05001112202',null,null)))) as r),
  '1:1:1', '3: dry_run yeni:atlanan:hatali = 1:1:1'); -- 3

-- 4) satır 1 (Öğretmen etiketi) -> durum yeni (etiket -> slug kabul edildi)
select is(
  (select r->'satirlar'->0->>'durum' from public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', true,
    jsonb_build_array(
      pg_temp.g124_satir('Kemal Sonnet','Öğretmen','05001112201',null,null),
      pg_temp.g124_satir('AYŞE   VAR','ogretmen','0500 111 22 00',null,null),
      pg_temp.g124_satir('Zeynep Yanlis','Bakıcı','05001112202',null,null)))) as r),
  'yeni', '4: Ogretmen etiketli satir -> durum yeni'); -- 4

-- 5) satır 2 (Ayşe Var, farklı yazım+telefon biçimi) -> zaten_kayitli
select is(
  (select r->'satirlar'->1->>'durum' from public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', true,
    jsonb_build_array(
      pg_temp.g124_satir('Kemal Sonnet','Öğretmen','05001112201',null,null),
      pg_temp.g124_satir('AYŞE   VAR','ogretmen','0500 111 22 00',null,null),
      pg_temp.g124_satir('Zeynep Yanlis','Bakıcı','05001112202',null,null)))) as r),
  'zaten_kayitli', '5: mevcut personelle ayni ad+telefon (normalize) -> zaten_kayitli'); -- 5

-- 6) satır 3 (Bakıcı — tanımsız rol) -> hata:gecersiz_rol
select is(
  (select (r->'satirlar'->2->>'durum') || ':' || (r->'satirlar'->2->>'kod')
     from public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', true,
       jsonb_build_array(
         pg_temp.g124_satir('Kemal Sonnet','Öğretmen','05001112201',null,null),
         pg_temp.g124_satir('AYŞE   VAR','ogretmen','0500 111 22 00',null,null),
         pg_temp.g124_satir('Zeynep Yanlis','Bakıcı','05001112202',null,null)))) as r),
  'hata:gecersiz_rol', '6: tanimsiz rol -> hata:gecersiz_rol'); -- 6

-- 7) dosya-içi mükerrer: iki satır aynı normalize ad + aynı normalize telefon -> gecersiz_girdi (tüm çağrı)
select throws_ok($$select public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', true,
  jsonb_build_array(
    pg_temp.g124_satir('Ikizler Ayni','ogretmen','05001112203',null,null),
    pg_temp.g124_satir('ikizler ayni','yardimci','0500 111 22 03',null,null))))$$,
  'P0001', 'gecersiz_girdi', '7: dosya ici mukerrer (ad+telefon) -> gecersiz_girdi'); -- 7

-- 8) 501 satır -> gecersiz_girdi (tavan kapısı, satır içeriği önemsiz).
-- %L (SQL literal, tırnak-kaçışlı) kullanılır — %s ham jsonb metnini
-- tırnaksız gömer ve "syntax error at or near '['" ile patlardı.
select throws_ok(
  format($$select public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', true, %L::jsonb))$$,
    (select jsonb_agg(pg_temp.g124_satir('Tavan Testi','ogretmen',null,null,null)) from generate_series(1,501))),
  'P0001', 'gecersiz_girdi', '8: 501 satir -> gecersiz_girdi'); -- 8

-- 9) hepsi-ya-hiç: yazma modunda (dry_run=false) hatalı satır varken -> gecersiz_girdi
select throws_ok($$select public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', false,
  jsonb_build_array(
    pg_temp.g124_satir('Yazma Gecerli','ogretmen','05001112210',null,null),
    pg_temp.g124_satir('Yazma Gecersiz','Bilinmeyen','05001112211',null,null))))$$,
  'P0001', 'gecersiz_girdi', '9: yazma modunda hatali satir varken -> gecersiz_girdi (hepsi-ya-hic)'); -- 9

-- 10) atomiklik: 9'daki başarısız çağrı HİÇBİR ŞEY yazmadı (yalnız fikstürdeki 1 kayıt kaldı)
select is(
  (select count(*)::int from staff_members where organization_id = '12400000-0000-0000-0000-000000000001'),
  1, '10: hepsi-ya-hic sonrasi staff_members sayisi DEGISMEDI (1)'); -- 10

-- 11) yazma: 2 geçerli yeni satır (biri etiketli rol+vardiya, diğeri vardiyasız) -> eklenen:atlanan = 2:0
select is(
  (select (r->>'eklenen') || ':' || (r->>'atlanan')
     from public.import_staff(pg_temp.g124_p('12400000-0000-0000-0000-000000000001', false,
       jsonb_build_array(
         pg_temp.g124_satir('Yeni Personel Bir','ogretmen','05001112220',null,null),
         pg_temp.g124_satir('Yeni Personel Iki','Yardımcı Personel','05001112221',null,'Tam Gün')))) as r),
  '2:0', '11: yazma -> eklenen 2, atlanan 0'); -- 11

-- 12) yazma sonrası staff_members sayısı 1 (fikstür) + 2 (yeni) = 3
select is(
  (select count(*)::int from staff_members where organization_id = '12400000-0000-0000-0000-000000000001'),
  3, '12: yazma sonrasi staff_members sayisi 1 -> 3'); -- 12

-- 13) yazılan 'Yeni Personel Iki' satırının role slug'ı 'yardimci' (etiket -> slug doğru koştu)
select is(
  (select role from staff_members where organization_id = '12400000-0000-0000-0000-000000000001' and name = 'Yeni Personel Iki'),
  'yardimci', '13: yazilan satirin role slug''i dogru (yardimci)'); -- 13

-- 14) 'Yeni Personel Bir' vardiyasız gönderildi -> yazıldıktan sonra default_shift 'sabah'
select is(
  (select default_shift from staff_members where organization_id = '12400000-0000-0000-0000-000000000001' and name = 'Yeni Personel Bir'),
  'sabah', '14: vardiya bos satir yazildiktan sonra default_shift sabah'); -- 14

-- 15) audit_log: TEK 'staff_member.imported' satırı, entity_type organization, diff eklenen/atlanan doğru
select is(
  (select action || ':' || entity_type || ':' || (diff->>'eklenen') || ':' || (diff->>'atlanan')
     from audit_log
     where organization_id = '12400000-0000-0000-0000-000000000001' and action = 'staff_member.imported'
     order by created_at desc, id desc limit 1),
  'staff_member.imported:organization:2:0',
  '15: audit_log staff_member.imported diff eklenen 2 atlanan 0'); -- 15
reset role;

-- 16) ACL: anon import_staff ÇALIŞTIRAMAZ
select is(has_function_privilege('anon', 'public.import_staff(jsonb)', 'execute'), false,
  '16: ACL anon import_staff CALISTIRAMAZ'); -- 16

-- ════════════════════════════════════════════════════════════════════
-- G114 Koşu D (C15 / KK17) — isteğe bağlı location_id girdisi. Kampüsler mevcut 16 iddiadan
-- SONRA eklenir: önce eklenseydi (11) iki aktif kampüste damgasız yazıp NOT NULL'a düşerdi.
-- ════════════════════════════════════════════════════════════════════
reset role;
select set_config('request.jwt.claims', '', true);

-- İkinci okul (org ekleme tetikleyicisi onun "Merkez"ini de açar) ve kampüsü; O'ya ikinci AKTİF kampüs L2.
insert into organizations (id, name, slug) values
  ('12400000-0000-0000-0000-000000000002','Okul 124 B','okul-124b-test');
insert into locations (id, organization_id, name) values
  ('12400000-0000-0000-0000-000000000102','12400000-0000-0000-0000-000000000001','Kampus 2 124'),
  ('12400000-0000-0000-0000-000000000202','12400000-0000-0000-0000-000000000002','Kampus 124 B');

-- İki yeni personeli verilen kampüsle yazar; yazılan satırların kampüs damgasını döndürür. Migration
-- yokken fırlayan istisna dosyayı kesmesin diye hata kodu metin olarak döner ((18) de koşsun).
create function pg_temp.g124_kampuslu_yaz(org uuid, kampus uuid) returns text
language plpgsql as $fn$
begin
  perform public.import_staff(jsonb_build_object(
    'organization_id', org, 'dry_run', false, 'location_id', kampus,
    'rows', jsonb_build_array(
      pg_temp.g124_satir('Kampus Personel Bir','ogretmen','05001112230',null,null),
      pg_temp.g124_satir('Kampus Personel Iki','asci','05001112231',null,null))));
  return (select string_agg(distinct location_id::text, ',')
            from staff_members
           where organization_id = org and name in ('Kampus Personel Bir', 'Kampus Personel Iki'));
exception when others then
  return 'hata:' || sqlstate;
end;
$fn$;

set local role authenticated; select pg_temp.g124_jwt('aaaa1240-0000-0000-0000-000000000001');

-- 17) owner, location_id = L2 ile yazar: yazılan her satırın staff_members.location_id değeri L2
select is(
  pg_temp.g124_kampuslu_yaz('12400000-0000-0000-0000-000000000001', '12400000-0000-0000-0000-000000000102'),
  '12400000-0000-0000-0000-000000000102',
  '17: location_id L2 verilince yazilan tum satirlarin staff_members.location_id degeri L2'); -- 17

-- 18) başka okulun kampüs kimliği -> yetkisiz (dry_run=true çağrıda da)
select throws_ok($$select public.import_staff(jsonb_build_object(
    'organization_id', '12400000-0000-0000-0000-000000000001', 'dry_run', true,
    'location_id', '12400000-0000-0000-0000-000000000202',
    'rows', jsonb_build_array(pg_temp.g124_satir('Yabanci Kampus Personel','ogretmen','05001112240',null,null))))$$,
  'P0001', 'yetkisiz', '18: baska okulun kampus kimligi -> yetkisiz (dry_run dahil)'); -- 18
reset role;

select * from finish();
rollback;
