begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- G57 Dalga D Görev D1 — `claim_purge_queue(uuid,int)` +
-- `finalize_purge_batch(uuid,bigint[],int,uuid)`. Kaynak: 20260909160000_
-- g57_purge_queue_rpc.sql, G57 Dalga D görev kartı §Adım 5. Emsal: fikstür
-- biçimi 72_g26_saklama.sql Kurulum bölümü (auth.users+organizations+organization_
-- members), yalnız-service_role EXECUTE reddi biçimi 99_g41_public.sql
-- (throws_ok 4-argümanlı form — '42501' 5 karakter, bkz. 15_saglamlastirma.sql).
--
-- Fikstür: org A107 (owner üyeli) purge_queue'ya 3 satır — İKİSİ AYNI
-- object_path (mükerrer kuyruk senaryosu, eşzamanlı imha toleransı); org
-- B107'ye 1 satır (çapraz-kiracı izolasyon hedefi). UUID öneki (dosya no
-- 107): org'lar '...-00000000a1'/'...-00000000b1', owner user
-- '...-0000000ac1'.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','10700000-0000-0000-0000-0000000ac001','authenticated','authenticated','owner-a107@test.local', now());

insert into organizations (id, name, slug) values
  ('10700000-0000-0000-0000-00000000a001','Okul A107','okul-a107-test'),
  ('10700000-0000-0000-0000-00000000b001','Okul B107','okul-b107-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('10700000-0000-0000-0000-00000000a001','10700000-0000-0000-0000-0000000ac001','owner','active');

insert into purge_queue (organization_id, bucket, object_path) values
  ('10700000-0000-0000-0000-00000000a001','child-photos','org107/child-c1/foto.jpg'),
  ('10700000-0000-0000-0000-00000000a001','child-photos','org107/child-c1/foto.jpg'), -- mükerrer (aynı yol)
  ('10700000-0000-0000-0000-00000000a001','child-photos','org107/child-c2/foto.jpg');

insert into purge_queue (organization_id, bucket, object_path) values
  ('10700000-0000-0000-0000-00000000b001','child-photos','org107/child-b1/foto.jpg');

-- ════════════════════════════════════════════════════════════════════
-- Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','claim_purge_queue', array['uuid','int'],
  'claim_purge_queue(uuid,int) fonksiyonu var'); -- 1
select has_function('public','finalize_purge_batch', array['uuid','bigint[]','int','uuid'],
  'finalize_purge_batch(uuid,bigint[],int,uuid) fonksiyonu var'); -- 2

select is(
  (select count(*)::int from purge_queue
    where organization_id in ('10700000-0000-0000-0000-00000000a001','10700000-0000-0000-0000-00000000b001')),
  4, 'sigorta#0: fikstur sonrasi purge_queue satir sayisi 4 (3 A107 + 1 B107)'); -- 3

-- ════════════════════════════════════════════════════════════════════
-- (1) Yetkiler — yalnız service_role EXECUTE alır.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10700000-0000-0000-0000-0000000ac001","role":"authenticated"}', true);
select throws_ok(
  $$select * from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200)$$,
  '42501', 'permission denied for function claim_purge_queue',
  '(1) authenticated rolune claim_purge_queue icin EXECUTE yok (org A owner iken bile)'); -- 4
reset role;

set local role anon;
select throws_ok(
  $$select * from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200)$$,
  '42501', 'permission denied for function claim_purge_queue',
  '(1b) anon rolune claim_purge_queue icin EXECUTE yok'); -- 5
reset role;

select function_privs_are('public','claim_purge_queue', array['uuid','int'], 'service_role',
  array['EXECUTE']::text[], 'ACL: service_role rolune claim_purge_queue icin YALNIZ EXECUTE var'); -- 6
select function_privs_are('public','finalize_purge_batch', array['uuid','bigint[]','int','uuid'], 'service_role',
  array['EXECUTE']::text[], 'ACL: service_role rolune finalize_purge_batch icin YALNIZ EXECUTE var'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- (2) claim_purge_queue(A,200) — TAM 3 satır, org B'nin satırı YOK.
-- ════════════════════════════════════════════════════════════════════
set local role service_role;

select is(
  (select count(*)::int from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200)),
  3, '(2a) claim_purge_queue(A107,200) organizasyon A nin TUM 3 satirini doner'); -- 8

select is(
  (select count(*)::int from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200) as t
    where t.id in (select id from purge_queue where organization_id = '10700000-0000-0000-0000-00000000b001')),
  0, '(2b) izolasyon: claim(A107) sonucunda org B107 nin satiri YOK'); -- 9

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (3) finalize_purge_batch(A, <org A nin 3 id si>, 2, null) — damgalar +
--     TEK audit satiri (p_silinen=2 > 0).
-- ════════════════════════════════════════════════════════════════════
set local role service_role;

select lives_ok(
  $$select public.finalize_purge_batch(
      '10700000-0000-0000-0000-00000000a001'::uuid,
      (select array_agg(id) from purge_queue where organization_id = '10700000-0000-0000-0000-00000000a001'::uuid),
      2, null)$$,
  '(3) finalize_purge_batch(A107, org A nin 3 id si, 2, null) basariyla calisir'); -- 10

reset role;

select is(
  (select count(*)::int from purge_queue
    where organization_id = '10700000-0000-0000-0000-00000000a001' and processed_at is not null),
  3, '(3 kaniti) finalize sonrasi org A107 nin 3 satirinin da processed_at DOLU'); -- 11

select is(
  (select count(*)::int from audit_log
    where organization_id = '10700000-0000-0000-0000-00000000a001'
      and action = 'data.deleted' and entity_type = 'purge_queue'),
  1, '(4) audit_log data.deleted/purge_queue icin org A107 basina TEK satir'); -- 12

select is(
  (select actor_id is null from audit_log
    where organization_id = '10700000-0000-0000-0000-00000000a001'
      and action = 'data.deleted' and entity_type = 'purge_queue'),
  true, '(4b) actor_id NULL (p_actor null gecirildi)'); -- 13

-- (5) diff anahtar kumesi TAM OLARAK {islenen,kategori,silinen} + yol/bucket YOK.
select is(
  (select array_agg(k order by k) from audit_log al, jsonb_object_keys(al.diff) k
    where al.organization_id = '10700000-0000-0000-0000-00000000a001'
      and al.action = 'data.deleted' and al.entity_type = 'purge_queue'),
  array['islenen','kategori','silinen'],
  '(5) diff anahtar kumesi TAM OLARAK {islenen,kategori,silinen} (baska alan yok)'); -- 14

select ok(
  (select diff::text !~ 'child-photos' from audit_log
    where organization_id = '10700000-0000-0000-0000-00000000a001'
      and action = 'data.deleted' and entity_type = 'purge_queue'),
  '(5b) VERİ MİNİMİZASYONU: diff::text icinde bucket adi (child-photos) GECMIYOR'); -- 15

-- ════════════════════════════════════════════════════════════════════
-- (6) Ikinci finalize_purge_batch AYNI id lerle, p_silinen=0 — idempotent:
--     satirlar ZATEN processed_at dolu (where processed_at is null WHERE
--     kosulundan dolayi UPDATE hicbir satiri etkilemez) + p_silinen=0
--     oldugundan audit YENIDEN YAZILMAZ.
-- ════════════════════════════════════════════════════════════════════
set local role service_role;

select lives_ok(
  $$select public.finalize_purge_batch(
      '10700000-0000-0000-0000-00000000a001'::uuid,
      (select array_agg(id) from purge_queue where organization_id = '10700000-0000-0000-0000-00000000a001'::uuid),
      0, null)$$,
  '(6) ikinci finalize_purge_batch cagrisi (AYNI id ler, p_silinen=0) lives_ok'); -- 16

reset role;

select is(
  (select count(*)::int from audit_log
    where organization_id = '10700000-0000-0000-0000-00000000a001'
      and action = 'data.deleted' and entity_type = 'purge_queue'),
  1, '(6 kaniti) ikinci finalize sonrasi audit_log HALA 1 satir (tekrar yazilmadi)'); -- 17

-- (7) bekleyen sayisi 0 — get_retention_summary(A) rol kapisi
-- gerektirdiginden (org.privacy owner+admin) burada dogrudan sayimla
-- olculur (plan D1 Adim 5, "kurulum zahmetliyse dogrudan" istisnasi).
select is(
  (select count(*)::int from purge_queue
    where organization_id = '10700000-0000-0000-0000-00000000a001' and processed_at is null),
  0, '(7) org A107 icin bekleyen (processed_at is null) satir sayisi 0'); -- 18

-- (8) izolasyon — org B107 nin satiri finalize dan HIC ETKILENMEDI.
select is(
  (select processed_at is null from purge_queue
    where organization_id = '10700000-0000-0000-0000-00000000b001'),
  true, '(8) izolasyon: org B107 nin satiri hala processed_at IS NULL'); -- 19

-- Son sigorta — hicbir satir SILINMEDI (finalize yalniz damgalar), toplam 4.
select is(
  (select count(*)::int from purge_queue
    where organization_id in ('10700000-0000-0000-0000-00000000a001','10700000-0000-0000-0000-00000000b001')),
  4, 'sigorta (final): tum senaryolar sonrasi purge_queue toplam satir sayisi hala 4 (finalize SILMEZ, yalniz damgalar)'); -- 20

-- ════════════════════════════════════════════════════════════════════
-- (9) G79 K2 — claimed_at iki asamali kilit (20260923120000 migration).
--     Org A107'nin ilk 3 satiri yukarida ZATEN finalize edildi (assert 18
--     bekleyen sayisinin 0 oldugunu kanitladi) — yeni bir bekleyen satir
--     kurup cift-claim / bayat-claim / finalize-sonrasi senaryolarini
--     dogruluyoruz. Toplam 3 YENI assert (21/22/23) — plan(20)->plan(23).
-- ════════════════════════════════════════════════════════════════════

insert into purge_queue (organization_id, bucket, object_path) values
  ('10700000-0000-0000-0000-00000000a001','child-photos','org107/child-c9/foto.jpg');

set local role service_role;

-- Kurulum (assert DEGIL): ilk claim'i CTE/sayimla harmanlamak yerine ayri
-- bir sonuc kumesine al (temp tablo) — (21) hem "ilk cagri 1 satir dondu"
-- hem "ikinci cagri 0 satir dondu" iddialarini TEK assert'te birlikte
-- kanitlar (plan(23) ile hizali kalmak icin toplam yeni assert TAM 3).
create temp table g79_ilk_claim as
  select count(*)::int as n from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200);

select ok(
  (select n from g79_ilk_claim) = 1
    and (select count(*)::int from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200)) = 0,
  '(21) cift claim: ilk claim_purge_queue cagrisi 1 satir dondu (temp tabloda dogrulandi), HEMEN ardindan ikinci cagri 0 satir doner (claimed_at 10 dk kilidi)'); -- 21

-- Bayat claim: claimed_at'i 11 dk geriye al (10 dk esigini asar).
update purge_queue set claimed_at = now() - interval '11 minutes'
 where organization_id = '10700000-0000-0000-0000-00000000a001' and processed_at is null;

select is(
  (select count(*)::int from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200)),
  1, '(22) bayat claim (11 dk once) yeniden islenebilir: ucuncu cagri 1 satir doner'); -- 22

-- Kurulum (assert DEGIL): (23) icin satiri finalize et (processed_at doldurur).
select public.finalize_purge_batch(
  '10700000-0000-0000-0000-00000000a001'::uuid,
  (select array_agg(id) from purge_queue where organization_id = '10700000-0000-0000-0000-00000000a001'::uuid and processed_at is null),
  1, null);

select is(
  (select count(*)::int from public.claim_purge_queue('10700000-0000-0000-0000-00000000a001'::uuid, 200)),
  0, '(23) processed_at dolu satir claim edilmez'); -- 23

reset role;

select * from finish();
rollback;
