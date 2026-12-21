-- G68-A/2 — 116_g68_veliler.sql. Spec docs/superpowers/specs/2026-09-18-g68-
-- veliler-ekrani-design.md §2 (RPC sözleşmesi + pgTAP listesi); plan
-- docs/superpowers/plans/2026-09-18-g68-veliler-ekrani.md "Dalga A".
-- Kalıp: 115_g67_yil_devri.sql (fikstür + pg_temp.*_jwt JWT rol geçişi +
-- throws_ok 4-argümanlı + sağ kenar `-- NN` numaralandırması), 57_vasi_veli.sql
-- bölüm D (`set constraints check_guardian_invariants_trg immediate;` HAM SQL
-- kalıbı — throws_ok/lives_ok DIŞINDA koşturulur, ilk çağrı o ana kadarki TÜM
-- bekleyen olayları denetler). UUID öneki '1160' (115'in '1150'siyle ÇAKIŞMAZ).
--
-- Üç RPC: update_guardian / link_guardian_child / unlink_guardian_child
-- (20260918100000_g68_veliler_rpc.sql, Sonnet-A). `check_guardian_
-- invariants_trg` DEFERRED'dir (20260814120000_g22_vasi_kurallar.sql:156-159)
-- — bu dosya `begin; ... rollback;` sarmalında çalıştığından HİÇ COMMIT
-- olmaz: `set constraints ... immediate;` yazılmadıkça trigger ASLA ateşlenmez
-- ve `gecersiz_durum` senaryosu (assert 28) sahte-yeşil olurdu. Fikstür
-- (A/B bağları) DEĞİŞMEZ-UYUMLU kurulur ki ilk `immediate` çağrısı (o ana
-- kadarki TÜM bekleyen olayları denetler) patlamasın; o noktadan sonra dosya
-- bir daha `deferred`e DÖNMEZ — kalan child_guardians DML'i (link/unlink)
-- ANINDA denetlenir.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29); -- Y5-4b: 32→29 — C bölümü (teacher yetkisiz, 12-14) ve teacher üyeliği kalktı · Y5-1: 39→32 — G bölümü (resend_parent_invitation, 33-39) kalktı (işlev ve invitations düştü)

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1160-0000-0000-0000-000000000001','authenticated','authenticated','owner1-116@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccc1160-0000-0000-0000-000000000001','authenticated','authenticated','owner2-116@test.local', now());

insert into organizations (id, name, slug) values
  ('11600000-0000-0000-0000-000000000001','Okul 116','okul-116-1-test'),
  ('11600000-0000-0000-0000-000000000002','Okul 116B','okul-116-2-test');

insert into organization_members (organization_id, user_id, role) values
  ('11600000-0000-0000-0000-000000000001','aaaa1160-0000-0000-0000-000000000001','owner'),
  ('11600000-0000-0000-0000-000000000002','cccc1160-0000-0000-0000-000000000001','owner');

-- Çocuklar — org1: A + B (velileri var) + C (BAĞSIZ, assert 28 fikstürü).
-- org2: 1 çocuk (izolasyon fikstürü). location_id `org_default_location`
-- trigger'ının her yeni org'a otomatik açtığı 'Merkez' kampüsü
-- (20260812100000_g20_lokasyon_kolonlar.sql:68).
insert into children (id, organization_id, first_name, last_name, birth_date, status, location_id) values
  ('11600000-0000-0000-0000-000000000401','11600000-0000-0000-0000-000000000001','CocukA','Cocuk116','2022-01-01','active',
     (select id from locations where organization_id='11600000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11600000-0000-0000-0000-000000000402','11600000-0000-0000-0000-000000000001','CocukB','Cocuk116','2022-01-01','active',
     (select id from locations where organization_id='11600000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11600000-0000-0000-0000-000000000403','11600000-0000-0000-0000-000000000001','CocukC','Cocuk116','2022-01-01','active',
     (select id from locations where organization_id='11600000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11600000-0000-0000-0000-000000000420','11600000-0000-0000-0000-000000000002','CocukOrg2','Cocuk116','2022-01-01','active',
     (select id from locations where organization_id='11600000-0000-0000-0000-000000000002' and name='Merkez'));

-- Veliler — org1: G1 (A'nın birincil+temsilcisi), G2 (B'nin birincil+
-- temsilcisi), G3 (SİLİNMİŞ — assert 18 fikstürü). org2: 1 veli (izolasyon
-- fikstürü). Telefonlar FARKLI (G2'nin telefonu assert 19'da G1'e verilecek).
insert into guardians (id, organization_id, full_name, phone, email, address) values
  ('11600000-0000-0000-0000-000000000601','11600000-0000-0000-0000-000000000001','Veli Bir116','05551110001','veli1-116@test.local','Merkez Sk. No:1 116'),
  ('11600000-0000-0000-0000-000000000602','11600000-0000-0000-0000-000000000001','Veli Iki116','05552220002','veli2-116@test.local','Merkez Sk. No:2 116'),
  ('11600000-0000-0000-0000-000000000603','11600000-0000-0000-0000-000000000001','Veli Uc116','05553330003',null,null),
  ('11600000-0000-0000-0000-000000000620','11600000-0000-0000-0000-000000000002','VeliOrg2-116','05554440004',null,null);
update guardians set deleted_at = now() where id = '11600000-0000-0000-0000-000000000603';

-- Bağlar — DEĞİŞMEZ-UYUMLU (A: G1 birincil+temsilci; B: G2 birincil+
-- temsilci) çünkü assert 28'in `set constraints ... immediate;` çağrısı o
-- ana kadarki TÜM bekleyen olayları denetler (57_vasi_veli.sql Bölüm D
-- yorumu). Çocuk C BİLİNÇLİ OLARAK bağsız bırakılır (assert 28 fikstürü —
-- `children` INSERT'i `child_guardians` trigger'ını hiç TETİKLEMEZ).
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact, is_legal_representative, receives_notifications) values
  ('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000401','11600000-0000-0000-0000-000000000601','anne', true, true, true, true, true),
  ('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000402','11600000-0000-0000-0000-000000000602','anne', true, true, true, true, true);

-- Geçici yardımcılar (yalnız bu transaction) — kalıp: 115_g67_yil_devri.sql.
create function pg_temp.g68_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.g68_update_p(org uuid, gid uuid, ad text, tel text, eposta text, adres text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'guardian_id', gid, 'full_name', ad, 'phone', tel, 'email', eposta, 'address', adres) $$;
create function pg_temp.g68_link_p(org uuid, gid uuid, cid uuid, rel text, flags jsonb default '{}'::jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'guardian_id', gid, 'child_id', cid, 'relation', rel) || flags $$;
create function pg_temp.g68_unlink_p(org uuid, gid uuid, cid uuid) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'guardian_id', gid, 'child_id', cid) $$;

-- ════════════════════════════════════════════════════════════════════
-- A. ŞEMA/ACL — fonksiyon varlığı + grant modeli (1-9).
-- ════════════════════════════════════════════════════════════════════

select has_function('public','update_guardian', array['jsonb'], 'update_guardian(jsonb) var'); -- 1
select has_function('public','link_guardian_child', array['jsonb'], 'link_guardian_child(jsonb) var'); -- 2
select has_function('public','unlink_guardian_child', array['jsonb'], 'unlink_guardian_child(jsonb) var'); -- 3

select is(has_function_privilege('authenticated','public.update_guardian(jsonb)','execute'), true,
  'authenticated update_guardian execute hakkı var'); -- 4
select is(has_function_privilege('authenticated','public.link_guardian_child(jsonb)','execute'), true,
  'authenticated link_guardian_child execute hakkı var'); -- 5
select is(has_function_privilege('authenticated','public.unlink_guardian_child(jsonb)','execute'), true,
  'authenticated unlink_guardian_child execute hakkı var'); -- 6

select is(has_function_privilege('anon','public.update_guardian(jsonb)','execute'), false,
  'anon update_guardian execute hakkı YOK'); -- 7
select is(has_function_privilege('anon','public.link_guardian_child(jsonb)','execute'), false,
  'anon link_guardian_child execute hakkı YOK'); -- 8
select is(has_function_privilege('anon','public.unlink_guardian_child(jsonb)','execute'), false,
  'anon unlink_guardian_child execute hakkı YOK'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- B. İzolasyon (10-11) — spec A→B SÖZLEŞME 2 "ÖNEMLİ SIRA SONUCU": kapı
--    ÇAĞRIDAKİ organization_id'ye göre denetlenir, satır arama ayrıca
--    organization_id'yle filtrelenir — çapraz-org id çift kapıdan geçemez.
-- ════════════════════════════════════════════════════════════════════

-- 10) owner2, KENDİ org'u (org2) kapısından geçer AMA guardian_id org1'in
--     velisi -> satır org2'de bulunamaz -> bulunamadi.
set local role authenticated; select pg_temp.g68_jwt('cccc1160-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000002','11600000-0000-0000-0000-000000000601','Deneme','05559990009',null,null))$$,
  'P0001','bulunamadi','10: owner2 org2 kapısından geçer ama org1 velisi bulunamadi'); -- 10
reset role;

-- 11) owner1 KENDİ org'u (org1) kapısından geçer, G1 (org1) geçerli veli AMA
--     çocuk org2'ye ait -> bulunamadi.
set local role authenticated; select pg_temp.g68_jwt('aaaa1160-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.link_guardian_child(pg_temp.g68_link_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','11600000-0000-0000-0000-000000000420','teyze'))$$,
  'P0001','bulunamadi','11: owner1 org1 velisini org2''nin çocuğuna bağlamaya çalışır -> bulunamadi'); -- 11
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C. teacher1 → yetkisiz (12-14): Y5-4b'de teacher üyeliğiyle birlikte
--    kalktı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- D. update_guardian — doğrulama + telefon tekilliği + audit (15-22).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated; select pg_temp.g68_jwt('aaaa1160-0000-0000-0000-000000000001');

-- 15) full_name 1 karakter -> gecersiz_girdi
select throws_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','A','05551110001','veli1-116@test.local','Merkez Sk. No:1 116'))$$,
  'P0001','gecersiz_girdi','15: full_name 1 karakter -> gecersiz_girdi'); -- 15

-- 16) telefon 5 hane -> gecersiz_girdi
select throws_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','Veli Bir116','12345','veli1-116@test.local','Merkez Sk. No:1 116'))$$,
  'P0001','gecersiz_girdi','16: telefon 5 hane -> gecersiz_girdi'); -- 16

-- 17) e-posta bozuk -> gecersiz_girdi
select throws_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','Veli Bir116','05551110001','abc@','Merkez Sk. No:1 116'))$$,
  'P0001','gecersiz_girdi','17: e-posta bozuk (abc@) -> gecersiz_girdi'); -- 17

-- 18) silinmiş veli (G3, deleted_at dolu) -> bulunamadi (satır araması
--     doğrulamadan ÖNCE — bu çağrının geçersiz biçimli hiçbir alanı yok).
select throws_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000603','Veli Uc116','05553330003',null,null))$$,
  'P0001','bulunamadi','18: silinmiş veli (G3) -> bulunamadi'); -- 18

-- 19) G2'nin telefonunu G1'e vermek -> telefon_kullanimda (biçim farklı ama
--     normalize edilmiş hâli G2'ninkiyle AYNI).
select throws_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','Veli Bir116','0555 222 00 02','veli1-116@test.local','Merkez Sk. No:1 116'))$$,
  'P0001','telefon_kullanimda','19: G2''nin telefonu G1''e verilirse telefon_kullanimda'); -- 19

-- 20) G1'e KENDİ telefonunun farklı biçimi -> lives_ok (`id <> v_gid`
--     sayesinde kendi telefonuyla ÇARPIŞMAZ; full_name/email/address AYNI
--     kalır, YALNIZ phone metni değişir).
select lives_ok(
  $$select public.update_guardian(pg_temp.g68_update_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','Veli Bir116','0 555 111 00 01','veli1-116@test.local','Merkez Sk. No:1 116'))$$,
  '20: G1 kendi telefonunu farklı biçimde girer -> lives_ok'); -- 20

-- 21) 20'nin satırı: guardians.phone artık YENİ (girilen) biçimde.
select results_eq(
  $$select phone from guardians where id = '11600000-0000-0000-0000-000000000601'$$,
  $$values ('0 555 111 00 01'::text)$$,
  '21: 20''nin çağrısı sonrası guardians.phone güncel'); -- 21

-- 22) 20'nin audit satırı: diff YALNIZ {"alanlar": ["phone"]} (full_name/
--     email/address DEĞİŞMEDİĞİNDEN diff'e girmez).
select ok(
  (select diff = '{"alanlar": ["phone"]}'::jsonb from audit_log
    where organization_id = '11600000-0000-0000-0000-000000000001'
      and action = 'guardian.updated' and entity_type = 'guardian'
      and entity_id = '11600000-0000-0000-0000-000000000601'),
  '22: guardian.updated diff yalnız alanlar:[phone]'); -- 22

-- ════════════════════════════════════════════════════════════════════
-- E. link_guardian_child — bayrak varsayılanı + zaten_bagli + izolasyon +
--    trigger'dan gecersiz_durum (23-28).
-- ════════════════════════════════════════════════════════════════════

-- 23) G1'i B'ye 'baba' ilişkisiyle bağla — bayrak GÖNDERİLMEDEN (varsayılan
--     is_primary=false; B'nin zaten G2 birincil+temsilcisi VAR, değişmez
--     korunur) -> lives_ok.
select lives_ok(
  $$select public.link_guardian_child(pg_temp.g68_link_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','11600000-0000-0000-0000-000000000402','baba'))$$,
  '23: G1''i B''ye baba ilişkisiyle bağla (bayraksız, varsayılan) -> lives_ok'); -- 23

-- 24) 23'ün satırı: relation='baba', is_primary=false (varsayılan uygulandı).
select results_eq(
  $$select relation, is_primary from child_guardians
     where child_id = '11600000-0000-0000-0000-000000000402' and guardian_id = '11600000-0000-0000-0000-000000000601'$$,
  $$values ('baba'::text, false)$$,
  '24: G1-B bağı relation=baba + is_primary=false (varsayılan)'); -- 24

-- 25) 23'ün audit satırı: guardian.linked, diff child_id+relation taşır.
select ok(
  (select diff = jsonb_build_object('child_id','11600000-0000-0000-0000-000000000402'::uuid,'relation','baba') from audit_log
    where organization_id = '11600000-0000-0000-0000-000000000001'
      and action = 'guardian.linked' and entity_type = 'guardian'
      and entity_id = '11600000-0000-0000-0000-000000000601'),
  '25: guardian.linked diff child_id+relation taşır'); -- 25

-- 26) AYNI bağı tekrar kurmaya çalışmak -> zaten_bagli.
select throws_ok(
  $$select public.link_guardian_child(pg_temp.g68_link_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','11600000-0000-0000-0000-000000000402','baba'))$$,
  'P0001','zaten_bagli','26: aynı bağı tekrar kurmak -> zaten_bagli'); -- 26

-- 27) org2'nin çocuğuna bağlamak (G2 ile — 11'in izolasyon senaryosu FARKLI
--     bir veliyle TEKRAR doğrulanır) -> bulunamadi.
select throws_ok(
  $$select public.link_guardian_child(pg_temp.g68_link_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000602','11600000-0000-0000-0000-000000000420','teyze'))$$,
  'P0001','bulunamadi','27: org2''nin çocuğuna bağlamak -> bulunamadi'); -- 27

-- 28) DEFERRED trigger'ı GERÇEK sinyale çevir (HAM SQL, throws_ok DIŞINDA —
--     57_vasi_veli.sql Bölüm D kalıbı): ilk çağrı o ana kadarki TÜM bekleyen
--     olayları denetler; fikstür (A/B bağları) + 23'ün eklediği satır (B'de
--     zaten birincil+temsilci G2 VAR) değişmez-uyumlu olduğundan bu satır
--     PATLAMAZ. Ardından çocuk C'ye (bağsız) G2'yi bayraksız bağlamak ->
--     is_primary=false + is_legal_representative=false ile İLK bağ ->
--     trigger ANINDA gecersiz_durum fırlatır (RPC bunu YAKALAMAZ/ÇEVİRMEZ,
--     spec §2 A→B SÖZLEŞME 4).
set constraints check_guardian_invariants_trg immediate;
select throws_ok(
  $$select public.link_guardian_child(pg_temp.g68_link_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000602','11600000-0000-0000-0000-000000000403','anne'))$$,
  'P0001','gecersiz_durum','28: bağsız çocuğun İLK velisi bayraksız bağlanınca trigger -> gecersiz_durum'); -- 28

-- ════════════════════════════════════════════════════════════════════
-- F. unlink_guardian_child — son_temsilci ön denetimi + audit + bulunamadi
--    (29-32). Kip artık IMMEDIATE (28'den itibaren) — her delete ANINDA
--    denetlenir.
-- ════════════════════════════════════════════════════════════════════

-- 29) A'nın TEK velisi G1'in bağını kaldırmak -> son_temsilci (RPC'nin
--     KENDİ ön denetimi, trigger'a ULAŞMADAN reddeder — delete hiç çalışmaz).
select throws_ok(
  $$select public.unlink_guardian_child(pg_temp.g68_unlink_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','11600000-0000-0000-0000-000000000401'))$$,
  'P0001','son_temsilci','29: A''nın tek velisi G1''in bağı kaldırılamaz -> son_temsilci'); -- 29

-- 30) B'de İKİ veli varken (G2 birincil+temsilci, G1 23'ten baba/ikincil)
--     G1'in bağını kaldırmak -> lives_ok (G2 kalan birincil+temsilci sayısı
--     hâlâ 1, değişmez bozulmaz).
select lives_ok(
  $$select public.unlink_guardian_child(pg_temp.g68_unlink_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000601','11600000-0000-0000-0000-000000000402'))$$,
  '30: B''de iki veli varken G1''in bağını kaldırmak -> lives_ok'); -- 30

-- 31) 30'un audit satırı: guardian.unlinked, diff child_id+relation taşır.
select ok(
  (select diff = jsonb_build_object('child_id','11600000-0000-0000-0000-000000000402'::uuid,'relation','baba') from audit_log
    where organization_id = '11600000-0000-0000-0000-000000000001'
      and action = 'guardian.unlinked' and entity_type = 'guardian'
      and entity_id = '11600000-0000-0000-0000-000000000601'),
  '31: guardian.unlinked diff child_id+relation taşır'); -- 31

-- 32) olmayan bağ (G2 ↔ A, hiç kurulmamış bir çift) -> bulunamadi.
select throws_ok(
  $$select public.unlink_guardian_child(pg_temp.g68_unlink_p('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000602','11600000-0000-0000-0000-000000000401'))$$,
  'P0001','bulunamadi','32: olmayan bağ (G2-A) -> bulunamadi'); -- 32
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G. resend_parent_invitation (33-39): Y5-1'de işlev ve invitations tablosu
--    düştüğü için yedi iddia ve yalnız onların kullandığı G4 / G5 velileri kalktı.
-- ════════════════════════════════════════════════════════════════════

select * from finish();
rollback;
