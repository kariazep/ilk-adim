-- G69 Dalga A/2 — 117_g69_veri_disa_aktarma.sql. Spec docs/superpowers/specs/
-- 2026-09-18-g69-veri-disa-aktarma-design.md §2 (RPC sözleşmesi + pgTAP
-- listesi); plan docs/superpowers/plans/2026-09-18-g69-veri-disa-aktarma.md
-- "Dalga A". Üç RPC (20260918110000_g69_veri_disa_aktarma.sql, Sonnet-A):
-- log_organization_export(jsonb) / export_organization_pii(jsonb) /
-- log_staff_export(jsonb).
--
-- İskelet: 116_g68_veliler.sql (fikstür şekli + pg_temp.*_jwt JWT rol geçişi
-- + throws_ok 4-argümanlı + sağ kenar `-- NN` numaralandırması),
-- 106_g57_riza_aal2.sql (auth.mfa_factors verified TOTP fikstürü — 'totp'::auth.
-- factor_type, 'verified'::auth.factor_status), 105_g57_veli_silme.sql
-- ({"aal":"aal2"} claim kalıbı), 95_g40_grant_paritesi.sql (grant ölçüm
-- kalıbı), 55_driver_rpc.sql:151-153 (RPC dönüş DEĞERİNİN tek çağrıda
-- `is()` içine gömülerek okunması kalıbı).
--
-- ⚠ TEK-ÇAĞRI KURALI (K4 benzeri sahte-yeşil önlemi): `export_organization_
-- pii` içerik denetimleri (guardians/drivers sayıları + sızıntı +
-- audit) TEK bir RPC çağrısının dönüş değerinden türetilir — RPC audit_log'a
-- YAZDIĞI için birden fazla çağrı
-- "TEK pii.viewed satırı" iddiasını BOZAR. Dönüş jsonb'si `create temp table
-- ... as select` ile TEK sefer yakalanır (pg_temp.g69_pii_capture), sonraki
-- tüm assert'ler bu yakalanmış değerden okunur — RPC bir daha ÇAĞRILMAZ.
--
-- UUID öneki '1170' / '11700000-…' — mevcut dosyalarla (1150/1160/…) ÇAKIŞMAZ.
-- Kullanıcılar: U1 (org A kurucu, MFA faktörlü) aaaa1170…, U2 (org A
-- yönetici) bbbb1170…, U3 (org B kurucu, faktörsüz) cccc1170…. (U4 — org A
-- öğretmeni dddd1170… — Y5-4b'de teacher üyeliğiyle birlikte kalktı.)
--
-- Y5-3b (20261210100000_y5_hesap_bagi_kolonlari.sql): staff_members.user_id ve
-- log_staff_export'un "kendi" yolu düştü (yalnız owner / admin; öbürleri
-- yetkisiz). S1 fikstüründen user_id çıktı; 60 "U4 yetkisiz"e, 61 "60'ın audit
-- satırı YOK"a çevrildi.
--
-- Hız sınırlayıcı söküldü (Y3-6): üç işlevin saatlik sınır kapısı kalktı; sınırı ölçen üç iddiadan ikisi (40, 59)
-- düştü, üçüncüsü (70) kurucunun başarılı çağrısına çevrildi ve denetim satırı iddiası (70b) eklendi.
--
-- ⚠ Bu dosya YEREL SUPABASE CLI komutuyla KOŞULMADI (yığın bu dalgada
-- Sonnet-A'nın kullanımında; Sonnet-A'nın migration'ı henüz uygulanmadıysa
-- bu dosya Opus denetim kapısında İLK KEZ KIRMIZI/YEŞİL görülecek).
--
-- G69-A-1 (Dalga A Opus bulguları kapanışı): girdi sertliği dalları (29-38,
-- 59-60) + `children` assert'lerinin Rev. 2'ye uyarlanması (43, 47-48) —
-- `children` tablosunda `national_id` sütunu YOKTUR, `export_organization_
-- pii` dönüşünde `children` ANAHTARI YOKTUR (eski "DAİMA [] döner" iddiası
-- kaldırıldı).
--
-- G69-F-1 (Dalga F-1 kapanışı, rapor 70 §5 #3, kullanıcı kararı
-- 2026-09-19; migration 20260919100000_g69_f_kapanis.sql): yeni bölüm C —
-- log_organization_export'un (BU migration'da DEĞİŞMEYEN) davranışını
-- kilitleyen iki regresyon assert'i (41-43; 72 numaralı test'in beklentisi
-- 1→2 GÜNCELLENDİ); log_staff_export'a eklenen üyelik ön kapısının
-- assert'i (69 — org dışı çağıran artık `bulunamadi` DEĞİL `yetkisiz` alır;
-- 66 numaralı test [org ÜYESİ U1 + olmayan id → bulunamadi] DEĞİŞMEDİ).
--
-- Ön kayıt modülü söküldü (Y3-3, 2026-11-14): ön kayıt fikstürü, sigorta#0'ın
-- ham ön kayıt sayısı (4), dönüşteki ön kayıt anahtarının içerik/sızıntı/
-- audit-diff assert'leri (48, 49, 51, 58) düştü; 55 numaralı test'in anahtar
-- kümesi {kapsam, guardians, drivers} oldu. Kuyruk numaraları yeniden
-- numaralanmadı: sağ kenar numaralarında boşluk bu düşen assert'lerdir.

begin;
create extension if not exists pgtap with schema extensions;
select plan(64); -- Y5-4b: 66→64 — 60 ve 62 (U4 teacher yetkisiz) iddiaları ile U4'ün teacher üyeliği kalktı; 61 (postgres) durur · Y3-6: 67 - 2 (hız sınırı iddiaları 40, 59) + 1 (70b) = 66; 70 kurucunun başarılı çağrısına çevrildi · Y5-3b: 66→66 — 60 ve 61 "kendi" yolu yerine yetkisiz / audit yok

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1170-0000-0000-0000-000000000001','authenticated','authenticated','owner1-117@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbb1170-0000-0000-0000-000000000001','authenticated','authenticated','admin1-117@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccc1170-0000-0000-0000-000000000001','authenticated','authenticated','owner2-117@test.local', now());

insert into organizations (id, name, slug) values
  ('11700000-0000-0000-0000-000000000001','Okul 117','okul-117-1-test'),
  ('11700000-0000-0000-0000-000000000002','Okul 117B','okul-117-2-test');

insert into organization_members (organization_id, user_id, role) values
  ('11700000-0000-0000-0000-000000000001','aaaa1170-0000-0000-0000-000000000001','owner'),
  ('11700000-0000-0000-0000-000000000001','bbbb1170-0000-0000-0000-000000000001','admin'),
  ('11700000-0000-0000-0000-000000000002','cccc1170-0000-0000-0000-000000000001','owner');

-- Çocuklar — org A ×2, org B ×1. location_id = `org_default_location`
-- trigger'ının her yeni org'a otomatik açtığı 'Merkez' kampüsü.
-- `children.national_id` SÜTUNU YOKTUR (spec Rev. 2 §2 — export_organization_
-- pii dönüşünde `children` ANAHTARI YOKTUR); bu fikstür yalnız sigorta#0
-- çocuk sayısı assert'i (#3) için kullanılır.
insert into children (id, organization_id, first_name, last_name, birth_date, location_id) values
  ('11700000-0000-0000-0000-000000000401','11700000-0000-0000-0000-000000000001','CocukA','Cocuk117','2022-01-01',
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11700000-0000-0000-0000-000000000402','11700000-0000-0000-0000-000000000001','CocukB','Cocuk117','2022-01-01',
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11700000-0000-0000-0000-000000000420','11700000-0000-0000-0000-000000000002','CocukOrg2','Cocuk117','2022-01-01',
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000002' and name='Merkez'));

-- Veliler — org A: G1+G2 (national_id dolu, canlı), G3 (national_id dolu +
-- deleted_at DOLU — silinmiş süzgecinin kanıtı). org B: G4 (national_id
-- TANINABİLİR benzersiz bir değer — sızıntı testi bu metni arar).
insert into guardians (id, organization_id, full_name, phone, national_id) values
  ('11700000-0000-0000-0000-000000000601','11700000-0000-0000-0000-000000000001','Veli Bir117','05561110001','11100011100'),
  ('11700000-0000-0000-0000-000000000602','11700000-0000-0000-0000-000000000001','Veli Iki117','05561110002','22200022200'),
  ('11700000-0000-0000-0000-000000000603','11700000-0000-0000-0000-000000000001','Veli Uc117','05561110003','33300033300'),
  ('11700000-0000-0000-0000-000000000620','11700000-0000-0000-0000-000000000002','VeliOrg2-117','05561110004','99900099900');
update guardians set deleted_at = now() where id = '11700000-0000-0000-0000-000000000603';

-- Şoförler — org A: D1 (active) + D2 (inactive — arşivli şoförün de pakete
-- girdiğinin kanıtı) + org B: D3. `drivers`de `deleted_at` YOK — süzgeçsiz.
insert into drivers (id, organization_id, location_id, name, national_id, status) values
  ('11700000-0000-0000-0000-000000000801','11700000-0000-0000-0000-000000000001',
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000001' and name='Merkez'),
     'Sofor Bir117','44400044400','active'),
  ('11700000-0000-0000-0000-000000000802','11700000-0000-0000-0000-000000000001',
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000001' and name='Merkez'),
     'Sofor Iki117','55500055500','inactive'),
  ('11700000-0000-0000-0000-000000000820','11700000-0000-0000-0000-000000000002',
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000002' and name='Merkez'),
     'Sofor Org2-117','66600066600','active');

-- Personel — S1 (org A, aktif öğretmen; Y5-3b'ye dek U4'e bağlıydı), S2 (org A;
-- arşivli — `active=false` "bulunamadi" SAYILMAZ kanıtı).
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('11700000-0000-0000-0000-000000000901','11700000-0000-0000-0000-000000000001','Personel Bir117','ogretmen','tam-gun',
     true,
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11700000-0000-0000-0000-000000000902','11700000-0000-0000-0000-000000000001','Personel Iki117','asci','sabah',
     false,
     (select id from locations where organization_id='11700000-0000-0000-0000-000000000001' and name='Merkez'));

-- U1 — verified TOTP faktörü (106_g57_riza_aal2.sql fikstürü AYNEN). U2/U3
-- HİÇ faktör TAŞIMAZ (U3'ün fail-open muafiyet kanıtı için bilerek eklenmedi).
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('aaaa1170-1010-0000-0000-000000000001','aaaa1170-0000-0000-0000-000000000001',
        'Test TOTP U1-117','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-U1-117');

-- Geçici yardımcılar (yalnız bu transaction).
create function pg_temp.g69_jwt(uid uuid, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true) $$;
create function pg_temp.g69_org_p(org uuid, paketler text[], tckn boolean default false, saglik boolean default false) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'paketler', to_jsonb(paketler),
                             'hassas', jsonb_build_object('tckn', tckn, 'saglik', saglik)) $$;
create function pg_temp.g69_pii_p(org uuid) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org) $$;
create function pg_temp.g69_staff_p(org uuid, staff uuid) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'staff_id', staff) $$;

-- ════════════════════════════════════════════════════════════════════
-- Sigorta#0 — fikstür kurulduktan HEMEN SONRA, hiçbir RPC çağrısı ÖNCESİ
-- (K4 kuralı): org A'da beklenen satır sayıları.
-- ════════════════════════════════════════════════════════════════════

select is(
  (select count(*)::int from guardians where organization_id='11700000-0000-0000-0000-000000000001' and deleted_at is null),
  2, 'sigorta#0: org A''da silinmemis veli sayisi 2 (G1+G2, G3 silinmis)'); -- 1
select is(
  (select count(*)::int from drivers where organization_id='11700000-0000-0000-0000-000000000001'),
  2, 'sigorta#0: org A''da sofor sayisi 2 (D1 active + D2 inactive)'); -- 2
select is(
  (select count(*)::int from children where organization_id='11700000-0000-0000-0000-000000000001'),
  2, 'sigorta#0: org A''da cocuk sayisi 2'); -- 3

-- ════════════════════════════════════════════════════════════════════
-- A. ŞEMA/ACL — fonksiyon varlığı + grant modeli (5-19).
-- ════════════════════════════════════════════════════════════════════

select has_function('public','log_organization_export', array['jsonb'], 'log_organization_export(jsonb) var'); -- 5
select has_function('public','export_organization_pii', array['jsonb'], 'export_organization_pii(jsonb) var'); -- 6
select has_function('public','log_staff_export', array['jsonb'], 'log_staff_export(jsonb) var'); -- 7

select is(has_function_privilege('authenticated','public.log_organization_export(jsonb)','execute'), true,
  'authenticated log_organization_export execute hakkı var'); -- 8
select is(has_function_privilege('authenticated','public.export_organization_pii(jsonb)','execute'), true,
  'authenticated export_organization_pii execute hakkı var'); -- 9
select is(has_function_privilege('authenticated','public.log_staff_export(jsonb)','execute'), true,
  'authenticated log_staff_export execute hakkı var'); -- 10

select is(has_function_privilege('anon','public.log_organization_export(jsonb)','execute'), false,
  'anon log_organization_export execute hakkı YOK'); -- 11
select is(has_function_privilege('anon','public.export_organization_pii(jsonb)','execute'), false,
  'anon export_organization_pii execute hakkı YOK'); -- 12
select is(has_function_privilege('anon','public.log_staff_export(jsonb)','execute'), false,
  'anon log_staff_export execute hakkı YOK'); -- 13

select is(
  (select prosecdef from pg_proc where proname='log_organization_export' and pronamespace='public'::regnamespace),
  true, 'log_organization_export: SECURITY DEFINER (prosecdef=true)'); -- 14
select is(
  (select prosecdef from pg_proc where proname='export_organization_pii' and pronamespace='public'::regnamespace),
  true, 'export_organization_pii: SECURITY DEFINER (prosecdef=true)'); -- 15
select is(
  (select prosecdef from pg_proc where proname='log_staff_export' and pronamespace='public'::regnamespace),
  true, 'log_staff_export: SECURITY DEFINER (prosecdef=true)'); -- 16

select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='log_organization_export' and pronamespace='public'::regnamespace),
  true, 'log_organization_export: proconfig search_path=public iceriyor'); -- 17
select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='export_organization_pii' and pronamespace='public'::regnamespace),
  true, 'export_organization_pii: proconfig search_path=public iceriyor'); -- 18
select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='log_staff_export' and pronamespace='public'::regnamespace),
  true, 'log_staff_export: proconfig search_path=public iceriyor'); -- 19

-- ════════════════════════════════════════════════════════════════════
-- B. log_organization_export — kapı sırası + audit + izolasyon + girdi
--    sertliği (20-40).
-- ════════════════════════════════════════════════════════════════════

-- 20) admin (U2) org A'da aal2 ile bile -> yetkisiz (gate 1, owner degil).
set local role authenticated; select pg_temp.g69_jwt('bbbb1170-0000-0000-0000-000000000001','aal2');
select throws_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000001', array['ogrenciler']))$$,
  'P0001','yetkisiz','20: admin (U2) log_organization_export -> yetkisiz'); -- 20
reset role;

-- 21) owner (U1, MFA faktörlü) aal1 -> gate 2 (MFA kapısı) sabit açık (Y3-4a, 2026-11-14):
--     kapıdan GEÇER ve kapıdan sonraki ilk kapıda (gate 3, boş paketler)
--     gecersiz_girdi alır. Başarılı bir çağrı org A'daki data.exported satırını
--     ikiye çıkarıp 23-25 iddialarını bozardı; bu yüzden boş paketler kullanılır.
set local role authenticated; select pg_temp.g69_jwt('aaaa1170-0000-0000-0000-000000000001','aal1');
select throws_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000001', array[]::text[]))$$,
  'P0001','gecersiz_girdi','21: owner (U1, faktorlu) aal1 log_organization_export -> MFA kapisindan gecer, bos girdi listesinde gecersiz_girdi'); -- 21
reset role;

-- 22-25) owner (U1) aal2 -> lives_ok + audit satiri + diff icerigi.
set local role authenticated; select pg_temp.g69_jwt('aaaa1170-0000-0000-0000-000000000001','aal2');
select lives_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000001', array['ogrenciler','veliler'], true, false))$$,
  '22: owner (U1) aal2 log_organization_export -> lives_ok'); -- 22
reset role;

select is(
  (select count(*)::int from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001'
      and action='data.exported' and entity_type='organization'
      and entity_id='11700000-0000-0000-0000-000000000001'),
  1, '23: 22''in cagrisi sonrasi org A''da data.exported/organization satiri TEK'); -- 23
select is(
  (select diff->'paketler' from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001'
      and action='data.exported' and entity_type='organization' and entity_id='11700000-0000-0000-0000-000000000001'),
  to_jsonb(array['ogrenciler','veliler']),
  '24: 22''in audit diff->paketler gonderilen dizi ile AYNI'); -- 24
select is(
  (select diff->'hassas' from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001'
      and action='data.exported' and entity_type='organization' and entity_id='11700000-0000-0000-0000-000000000001'),
  jsonb_build_object('tckn', true, 'saglik', false),
  '25: 22''in audit diff->hassas {tckn:true,saglik:false} ile AYNI'); -- 25

-- 26) owner (U3, faktorsuz) aal1, KENDI org'u (org B) -> lives_ok (fail-open
--     kaniti: MFA kurmamis kullanici aal1'de gecer).
set local role authenticated; select pg_temp.g69_jwt('cccc1170-0000-0000-0000-000000000001','aal1');
select lives_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000002', array['ogrenciler']))$$,
  '26: owner (U3, faktorsuz) aal1 KENDI org''unda (org B) log_organization_export -> lives_ok'); -- 26

-- 27) AYNI U3, org A (kendi org'u DEGIL) -> yetkisiz (gate 1, uye degil).
select throws_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000001', array['ogrenciler']))$$,
  'P0001','yetkisiz','27: owner (U3) org A''da (kendi org''u degil) -> yetkisiz'); -- 27
reset role;

-- 28) bos paketler -> gecersiz_girdi.
set local role authenticated; select pg_temp.g69_jwt('aaaa1170-0000-0000-0000-000000000001','aal2');
select throws_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000001', array[]::text[]))$$,
  'P0001','gecersiz_girdi','28: bos paketler dizisi -> gecersiz_girdi'); -- 28

-- 29) katalog disi paket adi -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export(pg_temp.g69_org_p('11700000-0000-0000-0000-000000000001', array['ogrenciler','uydurma']))$$,
  'P0001','gecersiz_girdi','29: katalog disi paket adi (uydurma) -> gecersiz_girdi'); -- 29

-- 30-39) girdi sertliği (Dalga A Opus bulguları 1/2 kapanışı; spec Rev. 2
--        §2). AYNI U1+aal2 baglaminda (28/29'dan devam) — KAPI 1 (yetkisiz)
--        böylece geçilir (KAPI 2 — mfa_gerekli — Y5-1'de kalktı), ölçülen yalnız KAPI 3
--        (organization_id/paketler/hassas girdi sertliği). Yeni bir lives_ok
--        YOK (TEK-ÇAĞRI'yı ve 23 numaralı "TEK satır" iddiasını BOZAR) —
--        hepsi throws_ok, hicbiri audit_log'a satir yazmaz.

-- 30) gecersiz organization_id (uuid degil) -> gecersiz_girdi (22P02 DEGIL).
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"abc","paketler":["ogrenciler"]}'::jsonb)$$,
  'P0001','gecersiz_girdi','30: gecersiz organization_id ("abc") -> gecersiz_girdi (22P02 DEGIL)'); -- 30

-- 31) organization_id anahtari YOK -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export('{"paketler":["ogrenciler"]}'::jsonb)$$,
  'P0001','gecersiz_girdi','31: organization_id anahtari yok -> gecersiz_girdi'); -- 31

-- 32) paketler anahtari YOK -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'P0001','gecersiz_girdi','32: paketler anahtari yok -> gecersiz_girdi'); -- 32

-- 33) paketler dizi DEGIL (dize) -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":"ogrenciler"}'::jsonb)$$,
  'P0001','gecersiz_girdi','33: paketler dizi degil (dize) -> gecersiz_girdi'); -- 33

-- 34) paketler: [null] -> gecersiz_girdi (Opus bulgusu 1 — NULL eleman
--     eskiden `<> all(...)` ifadesinde sessizce NULL'a dusup kapiyi aciyordu).
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":[null]}'::jsonb)$$,
  'P0001','gecersiz_girdi','34: paketler [null] eleman -> gecersiz_girdi (Opus bulgusu 1)'); -- 34

-- 35) paketler: [""] (bos dize eleman) -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":[""]}'::jsonb)$$,
  'P0001','gecersiz_girdi','35: paketler bos dize eleman [""] -> gecersiz_girdi'); -- 35

-- 36) paketler: [123] (dizi disi tip eleman) -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":[123]}'::jsonb)$$,
  'P0001','gecersiz_girdi','36: paketler sayi eleman [123] -> gecersiz_girdi'); -- 36

-- 37) hassas.tckn: "evet" (boolean DEGIL) -> gecersiz_girdi (22P02 DEGIL —
--     Opus bulgusu 2 kapandiginin kaniti: eski kod ::boolean cast'i try
--     disinda yapip 22P02 sizdiriyordu).
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":["ogrenciler"],"hassas":{"tckn":"evet"}}'::jsonb)$$,
  'P0001','gecersiz_girdi','37: hassas.tckn "evet" (boolean degil) -> gecersiz_girdi (Opus bulgusu 2, 22P02 DEGIL)'); -- 37

-- 38) hassas.saglik: 1 (sayi, boolean DEGIL) -> gecersiz_girdi.
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":["ogrenciler"],"hassas":{"saglik":1}}'::jsonb)$$,
  'P0001','gecersiz_girdi','38: hassas.saglik sayi (1) -> gecersiz_girdi'); -- 38

-- 39) hassas bir DIZI ([]) -> gecersiz_girdi (nesne DEGIL).
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":["ogrenciler"],"hassas":[]}'::jsonb)$$,
  'P0001','gecersiz_girdi','39: hassas dizi ([]) -> gecersiz_girdi'); -- 39
reset role;

-- 40 düştü (Y3-6): saatlik sınır kapısı işlevden kalktı; numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- C. log_organization_export — regresyon kilitleri (G69-F-1, rapor 70 §5
--    kapanışı, 41-43). Bu migration log_organization_export'u DEĞİŞTİRMEZ;
--    bu üç assert MEVCUT davranışı kilitler.
-- ════════════════════════════════════════════════════════════════════

-- 41-42) U3 (org B kurucusu, faktorsuz) aal1, KENDI org'u (org B), `hassas`
--        anahtari OLMADAN (ham jsonb — helper fonksiyon DEGIL) -> lives_ok
--        (anahtar yoksa iki bayrak da varsayilan false); ardindan org B'nin
--        EN SON data.exported satirinin diff->hassas {tckn:false,
--        saglik:false} ile AYNI (26 numarali cagridan SONRAKİ ikinci satir
--        — bu yuzden 72 numarali test artik 2 bekler).
set local role authenticated; select pg_temp.g69_jwt('cccc1170-0000-0000-0000-000000000001','aal1');
select lives_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000002","paketler":["ogrenciler"]}'::jsonb)$$,
  '41: U3 (org B) hassas anahtari OLMADAN log_organization_export -> lives_ok'); -- 41
reset role;

select is(
  (select diff->'hassas' from audit_log
    where organization_id='11700000-0000-0000-0000-000000000002' and action='data.exported'
    order by created_at desc, id desc limit 1),
  jsonb_build_object('tckn', false, 'saglik', false),
  '42: 41''in audit diff->hassas {tckn:false,saglik:false} ile AYNI (hassas anahtari olmadan varsayilan)'); -- 42

-- 43) U3 (org A UYESI DEGIL) + org A + paketler:[null] -> yetkisiz (KAPI 1
--     rol kapisi, KAPI 3 girdi dogrulamasindan ONCE calisir — dogrulandi:
--     migration satir 100-103 vs 126+; 34 numarali test AYNI paketler:[null]
--     govdesini U1 OWNER baglaminda kullanir ve gecersiz_girdi alir — burada
--     farkli kullanici/rol nedeniyle sonuc yetkisiz'e DUSER).
set local role authenticated; select pg_temp.g69_jwt('cccc1170-0000-0000-0000-000000000001','aal1');
select throws_ok(
  $$select public.log_organization_export('{"organization_id":"11700000-0000-0000-0000-000000000001","paketler":[null]}'::jsonb)$$,
  'P0001','yetkisiz','43: U3 (uye degil) + org A + paketler:[null] -> yetkisiz (KAPI 1, KAPI 3''ten ONCE)'); -- 43
reset role;

-- ════════════════════════════════════════════════════════════════════
-- D. export_organization_pii — kapı + dönüş şekli + sızıntı + audit (44-57).
-- ════════════════════════════════════════════════════════════════════

-- 44) admin (U2) -> yetkisiz.
set local role authenticated; select pg_temp.g69_jwt('bbbb1170-0000-0000-0000-000000000001','aal2');
select throws_ok(
  $$select public.export_organization_pii(pg_temp.g69_pii_p('11700000-0000-0000-0000-000000000001'))$$,
  'P0001','yetkisiz','44: admin (U2) export_organization_pii -> yetkisiz'); -- 44
reset role;

-- 45-52) owner (U1, faktörlü) aal1 — dönüş TEK sefer yakalanır (temp table); sonraki
--        tüm içerik/sızıntı assert'leri bu yakalanmış değerden okunur. Y3-4a: MFA
--        kapısı sabit açık, faktörlü owner aal1'de de kapıdan geçer ve dönüşü alır.
set local role authenticated; select pg_temp.g69_jwt('aaaa1170-0000-0000-0000-000000000001','aal1');
create temp table g69_pii_capture as
  select public.export_organization_pii(pg_temp.g69_pii_p('11700000-0000-0000-0000-000000000001')) as v;
reset role;

select is(
  jsonb_array_length((select v from g69_pii_capture) -> 'guardians'),
  2, '45: export_organization_pii guardians=2 (silinmis G3 haric)'); -- 45
select is(
  jsonb_array_length((select v from g69_pii_capture) -> 'drivers'),
  2, '46: export_organization_pii drivers=2 (arsivli sofor D2 DAHIL)'); -- 46
select is(
  (select v from g69_pii_capture) ? 'children',
  false, '47: export_organization_pii donusunde children ANAHTARI YOK (Rev. 2 — cocuk TCKN''si yok)'); -- 47
select ok(
  (select v::text from g69_pii_capture) not like '%99900099900%',
  '50: donen jsonb org B''nin guardian national_id degerini ICERMIYOR (sizinti yok)'); -- 50
select is(
  (select count(*)::int from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001' and action='pii.viewed' and entity_type='organization'),
  1, '52: 45-50''nin cagrisi sonrasi org A''da pii.viewed satiri TEK'); -- 52

drop table g69_pii_capture;

-- 53-58) 52'nin audit diff icerigi.
select is(
  (select diff->>'kapsam' from audit_log where organization_id='11700000-0000-0000-0000-000000000001' and action='pii.viewed'),
  'toplu', '53: pii.viewed diff->>kapsam = toplu'); -- 53
select is(
  (select diff ? 'children' from audit_log where organization_id='11700000-0000-0000-0000-000000000001' and action='pii.viewed'),
  false, '54: pii.viewed diff''inde children anahtari YOK (Rev. 2)'); -- 54
select is(
  (select (diff - 'kapsam' - 'guardians' - 'drivers') from audit_log where organization_id='11700000-0000-0000-0000-000000000001' and action='pii.viewed'),
  '{}'::jsonb, '55: pii.viewed diff''inin TAM anahtar kumesi {kapsam,guardians,drivers} (fazlasi yok)'); -- 55
select is(
  (select diff->>'guardians' from audit_log where organization_id='11700000-0000-0000-0000-000000000001' and action='pii.viewed'),
  '2', '56: pii.viewed diff->>guardians = 2'); -- 56
select is(
  (select diff->>'drivers' from audit_log where organization_id='11700000-0000-0000-0000-000000000001' and action='pii.viewed'),
  '2', '57: pii.viewed diff->>drivers = 2'); -- 57

-- 59 düştü (Y3-6): saatlik sınır kapısı işlevden kalktı; numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- E. log_staff_export — yonetici yolu + yetkisiz + bulunamadi + audit + üyelik ön
--    kapısı + girdi sertliği + kurucu yolu (60-70b). MFA kapısı YOK (SÖZLEŞME
--    7) — aal1 claim'i yeterli.
-- ════════════════════════════════════════════════════════════════════

-- 60-61) Y5-3b: "kendi" yolu kalktı — U4 (öğretmen; eskiden S1'in hesabı) S1
--        icin -> yetkisiz ve audit satiri YAZILMAZ. Y5-4b: 60 (U4 kimliğiyle)
--        U4'ün teacher üyeliğiyle birlikte kalktı; 61 (postgres) bu noktada S1
--        için audit satırı olmadığını ölçmeyi sürdürür.
select is(
  (select count(*)::int from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001'
      and action='data.exported' and entity_type='staff' and entity_id='11700000-0000-0000-0000-000000000901'),
  0, '61: 60''in audit satiri YOK (Y5-3b: yol=kendi kalkti)'); -- 61

-- 62) U4, S2 icin -> yetkisiz: Y5-4b'de U4'ün teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- 63-64) U2 (admin), S2 (arsivli, hesapsiz) icin -> lives_ok + audit
--        diff yol=yonetici (arsivli personel "bulunamadi" SAYILMAZ kaniti).
set local role authenticated; select pg_temp.g69_jwt('bbbb1170-0000-0000-0000-000000000001','aal1');
select lives_ok(
  $$select public.log_staff_export(pg_temp.g69_staff_p('11700000-0000-0000-0000-000000000001','11700000-0000-0000-0000-000000000902'))$$,
  '63: U2 (admin), S2 (arsivli/hesapsiz) icin log_staff_export -> lives_ok'); -- 63
reset role;
select ok(
  (select diff = jsonb_build_object('yol','yonetici') from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001'
      and action='data.exported' and entity_type='staff' and entity_id='11700000-0000-0000-0000-000000000902'),
  '64: 63''in audit diff YALNIZ {"yol":"yonetici"}'); -- 64

-- 65) U3 (org B kurucusu, org A ÜYESİ DEĞİL), S1 (org A, GERÇEK bir staff_id)
--     icin -> yetkisiz. G69-F-1 ÖNCESİ bu sonuç yol dallarından (ne kendi ne
--     yonetici) geliyordu; şimdi YENİ üyelik ön kapısından gelir (current_
--     role(org A) is null) — sonuç kodu AYNI kalır, tetikleyen kapı değişti.
set local role authenticated; select pg_temp.g69_jwt('cccc1170-0000-0000-0000-000000000001','aal1');
select throws_ok(
  $$select public.log_staff_export(pg_temp.g69_staff_p('11700000-0000-0000-0000-000000000001','11700000-0000-0000-0000-000000000901'))$$,
  'P0001','yetkisiz','65: U3 (org B kurucusu), S1 (org A) icin log_staff_export -> yetkisiz'); -- 65
reset role;

-- 66) olmayan staff_id, org UYESI (U1 owner) -> bulunamadi (uyelik on
--     kapisi GECILIR — U1 org A'nin uyesidir — sonra staff_members
--     sorgusu bulamaz).
set local role authenticated; select pg_temp.g69_jwt('aaaa1170-0000-0000-0000-000000000001','aal2');
select throws_ok(
  $$select public.log_staff_export(pg_temp.g69_staff_p('11700000-0000-0000-0000-000000000001','11700000-0000-0000-0000-000000000999'))$$,
  'P0001','bulunamadi','66: olmayan staff_id (org UYESI U1) -> bulunamadi'); -- 66

-- 67-68) girdi sertliği (Dalga A Opus bulguları kapanışı, spec Rev. 2 §2).
--        AYNI U1+aal2 baglaminda (66'dan devam) — gecersiz_girdi kapisi
--        uyelik/bulunamadi/yetkisiz kapilarindan ONCE calisir (migration
--        basi yorumu), bu yuzden ek rol degisimi GEREKMEZ.
select throws_ok(
  $$select public.log_staff_export('{"organization_id":"11700000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'P0001','gecersiz_girdi','67: log_staff_export staff_id anahtari yok -> gecersiz_girdi'); -- 67
select throws_ok(
  $$select public.log_staff_export('{"organization_id":"11700000-0000-0000-0000-000000000001","staff_id":"xyz"}'::jsonb)$$,
  'P0001','gecersiz_girdi','68: log_staff_export gecersiz staff_id ("xyz") -> gecersiz_girdi (22P02 DEGIL)'); -- 68
reset role;

-- 69) YENİ (G69-F-1, rapor 70 §5 #3) — U3 (org B kurucusu, org A ÜYESİ
--     DEĞİL) aal1 + OLMAYAN staff_id ile org A'ya çağrı -> yetkisiz (artık
--     `bulunamadi` DEĞİL — üyelik ön kapısı `staff_members` sorgusundan
--     ÖNCE çalışır, org dışı çağıran için varlık oracle'ı böylece kapanır;
--     66 numarali test [org ÜYESİ U1 + olmayan id] `bulunamadi` almaya
--     DEVAM eder çünkü U1 org A'nın ÜYESİDİR).
set local role authenticated; select pg_temp.g69_jwt('cccc1170-0000-0000-0000-000000000001','aal1');
select throws_ok(
  $$select public.log_staff_export(pg_temp.g69_staff_p('11700000-0000-0000-0000-000000000001','11700000-0000-0000-0000-000000000999'))$$,
  'P0001','yetkisiz','69: U3 (org A uyesi DEGIL) + olmayan staff_id -> yetkisiz (bulunamadi DEGIL — G69-F-1)'); -- 69
reset role;

-- 70-70b) Y3-6: saatlik sınır kapısı kalktı — U1 (kurucu), S1 icin -> lives_ok + audit
--         satiri (yol=yonetici). Eski iddia ayni cagrinin sinir asiminda reddedildigini olcuyordu.
set local role authenticated; select pg_temp.g69_jwt('aaaa1170-0000-0000-0000-000000000001','aal2');
select lives_ok(
  $$select public.log_staff_export(pg_temp.g69_staff_p('11700000-0000-0000-0000-000000000001','11700000-0000-0000-0000-000000000901'))$$,
  '70: U1 (kurucu), S1 icin log_staff_export -> lives_ok'); -- 70
reset role;
select is(
  (select count(*)::int from audit_log
    where organization_id='11700000-0000-0000-0000-000000000001'
      and action='data.exported' and entity_type='staff' and entity_id='11700000-0000-0000-0000-000000000901'
      and actor_id='aaaa1170-0000-0000-0000-000000000001' and diff = jsonb_build_object('yol','yonetici')),
  1, '70b: 70''in audit satiri TEK ve diff YALNIZ {"yol":"yonetici"}'); -- 70b

-- ════════════════════════════════════════════════════════════════════
-- F. İzolasyon (71-72) — org B kurucusunun (U3) 26'daki BAŞARILI çağrısının
--    audit izi org A'ya SIZMAZ; org B'de data.exported iki satır (26 + 41'in
--    çağrısı — G69-F-1, önceden tek satırdı).
-- ════════════════════════════════════════════════════════════════════

select is(
  (select count(*)::int from audit_log where organization_id='11700000-0000-0000-0000-000000000001' and actor_id='cccc1170-0000-0000-0000-000000000001'),
  0, '71: org A''da actor_id=U3 (org B kurucusu) audit satiri YOK'); -- 71
select is(
  (select count(*)::int from audit_log where organization_id='11700000-0000-0000-0000-000000000002' and action='data.exported'),
  2, '72: org B''de data.exported satiri IKI (26''nin ve 41''in cagrisi — G69-F-1)'); -- 72

select * from finish();
rollback;
