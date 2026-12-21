begin;
create extension if not exists pgtap with schema extensions;
select plan(14); -- Y5-4b: 16→14 — P5 (9, teacher yetkisiz) ve (16, V2 portal kullanıcısı) iddiaları ile teacher ve parent üyelikleri kalktı

-- G57 Dalga C Görev C1 — `soft_delete_guardian` RPC davranış testi. Kaynak:
-- docs/superpowers/plans/2026-09-09-g57-kvkk-guvenlik-borcu.md Görev C1 Adım
-- 2 (P1-P9 listesi AYNEN) + 20260909140000_g57_soft_delete_guardian.sql.
-- İskelet: 66_mfa_aal_politika.sql silindi (Y3-4a) — fikstür + `set local role
-- authenticated` → `set_config('request.jwt.claims', …)` → `reset role`
-- kalıbı; 73_g26_haklar.sql (`lives_ok`/`throws_ok` RPC çağrısı biçimi +
-- kvkk_requests fikstür kolonları).
--
-- ⚠ K4 (sahte-yeşil) kuralı — fikstür kurulduktan HEMEN SONRA sigorta#0.
--
-- Fikstür: org A105 (owner OA — faktörsüz; İKİNCİ owner OF —
-- verified TOTP faktörlü, P6'nın aal1 kapı-geçiş iddiası için), org B105 (owner OB,
-- çapraz-kiracı hedefi). Veliler: V1 (silinmemiş çocuk C1'e bağlı, is_primary
-- + is_legal_representative), V2 (BAĞSIZ — hiçbir child_guardians satırı
-- yok), V3 (yalnız `children.deleted_at` DOLU olan C3'e bağlı), org B105'te
-- VB (bağsız, izolasyon hedefi).
--
-- UUID öneki (dosya no 105): kullanıcılar a0510510…/c0510510…/d0510510…
-- (Y5-4b: teacher TA b0510510… ve V2 portal kullanıcısı e0510510-9000… kalktı); org A105 10510510-…-0001, org B105 …-0002; veliler
-- e0510510…, çocuklar f0510510….
--
-- G79 B4 (K5, rapor 79) — V2'nin fikstürdeki `guardians.user_id`'si baştan
-- NULL'dı (V2 hiç portala bağlanmamıştı). (16) asserti "silinen velinin
-- KENDİ `user_id` JWT'si ile 0 satır" senaryosunu sınamak için özel bir
-- `e0510510-9000-…` kullanıcısı + `guardians.user_id` ataması eklendi (atama
-- Y5-2'de kolonla birlikte kalktı; kullanıcı, `parent` üyeliği ve (16) Y5-4b'de kalktı)
-- (en az müdahaleli yol: mevcut owner/teacher kullanıcısını yeniden
-- KULLANMAK `guardians_select`'in `org.admin` dalını da tetikleyip (15) ile
-- (16)'yı aynı senaryoya indirgerdi — bu yüzden AYRI, özel bir kullanıcı).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','a0510510-0000-0000-0000-000000000001','authenticated','authenticated','owner-a105@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','c0510510-0000-0000-0000-000000000001','authenticated','authenticated','owner2-a105@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','d0510510-0000-0000-0000-000000000001','authenticated','authenticated','owner-b105@test.local', now());

insert into organizations (id, name, slug) values
  ('10510510-0000-0000-0000-000000000001','Okul A105','okul-a105-test'),
  ('10510510-0000-0000-0000-000000000002','Okul B105','okul-b105-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('10510510-0000-0000-0000-000000000001','a0510510-0000-0000-0000-000000000001','owner','active'),
  ('10510510-0000-0000-0000-000000000001','c0510510-0000-0000-0000-000000000001','owner','active'),
  ('10510510-0000-0000-0000-000000000002','d0510510-0000-0000-0000-000000000001','owner','active');

-- OF (owner A105 #2) — verified TOTP faktörü (P6'nın aal1 kapı-geçiş iddiası için).
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('c0510510-1010-0000-0000-000000000001','c0510510-0000-0000-0000-000000000001',
        'Test TOTP OF105','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-OF105');

insert into children (id, organization_id, first_name, last_name, birth_date, deleted_at) values
  ('f0510510-0000-0000-0000-000000000001','10510510-0000-0000-0000-000000000001','Cocuk105','Bir','2022-01-01', null),
  ('f0510510-0000-0000-0000-000000000003','10510510-0000-0000-0000-000000000001','Cocuk105','Uc','2021-01-01', now() - interval '1 year');

insert into guardians (id, organization_id, full_name, phone) values
  ('e0510510-0000-0000-0000-000000000001','10510510-0000-0000-0000-000000000001','Veli105 Bir','05551050001'),
  ('e0510510-0000-0000-0000-000000000002','10510510-0000-0000-0000-000000000001','Veli105 Iki (bagsiz)','05551050002'),
  ('e0510510-0000-0000-0000-000000000003','10510510-0000-0000-0000-000000000001','Veli105 Uc','05551050003'),
  ('e0510510-0000-0000-0000-000000000004','10510510-0000-0000-0000-000000000002','VeliB105','05551050004');

-- V1 -> C1 (silinmemis), V3 -> C3 (silinmis) — bagsizlik kontrolunun IKI
-- ucu. V2/VB HIC child_guardians satiri TASIMAZ (bagsiz).
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('10510510-0000-0000-0000-000000000001','f0510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000001','anne',true,true),
  ('10510510-0000-0000-0000-000000000001','f0510510-0000-0000-0000-000000000003','e0510510-0000-0000-0000-000000000003','anne',true,true);

-- G79 B4 — V2'nin portal kullanıcısı ve `parent` üyeliği (yalnız (16) içindi)
-- Y5-4b'de (16) ile birlikte kalktı.

-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği).
select results_eq(
  $$select count(*)::int from guardians where organization_id in
     ('10510510-0000-0000-0000-000000000001','10510510-0000-0000-0000-000000000002')$$,
  array[4], 'sigorta#0: fikstur sonrasi guardians satir sayisi 4 (V1/V2/V3/VB)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- P1 — owner A105 (OA, faktorsuz), V2 (bagsiz) -> lives_ok + deleted_at
--      dolu + audit_log'da guardian.deleted TEK satir, diff '{}'.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select lives_ok(
  $$select public.soft_delete_guardian('10510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000002')$$,
  'P1: owner A105 (faktorsuz) + bagsiz V2 -> lives_ok'); -- 2
reset role;

select is(
  (select deleted_at is not null from guardians where id='e0510510-0000-0000-0000-000000000002'),
  true, 'P1b: V2.deleted_at DOLU'); -- 3
select is(
  (select count(*)::int from audit_log
    where organization_id='10510510-0000-0000-0000-000000000001'
      and action='guardian.deleted' and entity_type='guardian'
      and entity_id='e0510510-0000-0000-0000-000000000002'
      and diff='{}'::jsonb),
  1, 'P1c: audit_log guardian.deleted icin TEK satir, diff bos (PII yok)'); -- 4

-- ════════════════════════════════════════════════════════════════════
-- P2 — owner A105, V1 (silinmemis C1'e bagli) -> throws_ok 'veli_bagli';
--      deleted_at HALA null.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select public.soft_delete_guardian('10510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000001')$$,
  'P0001','veli_bagli',
  'P2: owner A105 + V1 (silinmemis cocuga bagli) -> veli_bagli'); -- 5
reset role;

select is(
  (select deleted_at from guardians where id='e0510510-0000-0000-0000-000000000001'),
  null, 'P2b: V1.deleted_at HALA null (silinmedi)'); -- 6

-- ════════════════════════════════════════════════════════════════════
-- P3 — owner A105, V3 (yalniz SILINMIS C3'e bagli) -> lives_ok (bagsizlik
--      kontrolu deleted_at'i OLAN cocugu SAYMAZ).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select lives_ok(
  $$select public.soft_delete_guardian('10510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000003')$$,
  'P3: owner A105 + V3 (yalniz silinmis cocuga bagli) -> lives_ok'); -- 7
reset role;

-- ════════════════════════════════════════════════════════════════════
-- P4 — owner A105, VB (org B105'te) -> throws_ok 'bulunamadi' (org
--      izolasyonu negatifi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select public.soft_delete_guardian('10510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000004')$$,
  'P0001','bulunamadi',
  'P4 (izolasyon negatifi): owner A105 + VB (org B105) -> bulunamadi'); -- 8
reset role;

-- P5 (9) — teacher A105 (TA) yetkisiz negatifi Y5-4b'de teacher üyeliğiyle
-- birlikte kalktı (numara boş kalır).

-- ════════════════════════════════════════════════════════════════════
-- P6 — owner A105 #2 (OF, verified TOTP faktorlu) + aal1 claim -> MFA
--      kapisindan GECER (kapi sabit acik; faktorlu owner aal1de de ilerler)
--      ve V2 P1de silindigi icin arama adiminda throws_ok 'bulunamadi'
--      (kapidan sonraki ilk kapiya ulasir).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"c0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select throws_ok(
  $$select public.soft_delete_guardian('10510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000002')$$,
  'P0001','bulunamadi',
  'P6: owner A105 #2 (faktorlu) aal1 -> MFA kapisindan gecer, sonraki kapida (V2 silinmis) bulunamadi'); -- 10
reset role;

-- ════════════════════════════════════════════════════════════════════
-- P7 — V2 P1'de SILINDI; kvkk_requests'e (silme, guardian_id=V2, child_id
--      null, bekliyor) satir eklenir; resolve_kvkk_request('islendi') artik
--      GERCEK durumu yansittigi icin lives_ok (veli_silinmemis kapisi acildi).
-- ════════════════════════════════════════════════════════════════════
insert into kvkk_requests (id, organization_id, guardian_id, child_id, request_type, status) values
  ('10510510-0000-0000-0000-000000009001','10510510-0000-0000-0000-000000000001',
   'e0510510-0000-0000-0000-000000000002', null, 'silme', 'bekliyor');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('10510510-0000-0000-0000-000000000001','10510510-0000-0000-0000-000000009001','islendi','not')$$,
  'P7: V2 (P1de silindi) icin silme talebi islendi -> lives_ok (veli_silinmemis kapisi artik gecer)'); -- 11
reset role;

-- ════════════════════════════════════════════════════════════════════
-- P8 — IKINCI soft_delete_guardian(V2) cagrisi -> throws_ok 'bulunamadi'
--      (idempotent DEGIL, acik hata — deleted_at is null filtresi artik
--      eslesmiyor).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select public.soft_delete_guardian('10510510-0000-0000-0000-000000000001','e0510510-0000-0000-0000-000000000002')$$,
  'P0001','bulunamadi',
  'P8: V2 icin IKINCI cagri -> bulunamadi (idempotent degil, acik hata)'); -- 12
reset role;

-- ════════════════════════════════════════════════════════════════════
-- P9 — V2 fiziksel satirinin son durumu: deleted_at DOLU (postgres rolu,
--      RLS bypass — fiziksel durum kaniti). G79 B4 ONCESI guardians_select
--      politikasi (20260808110000_merkez_policyler_a.sql:83-91) deleted_at'e
--      HIC bakmiyordu — liste sureci istemci tarafinda (features/privacy/
--      api.ts fetchConsentChildren kalibi) `is('deleted_at', null)` ile
--      yapiliyordu. G79 (migration 20260923130000) politikaya `deleted_at
--      is null and` ekledi — RLS seviyesindeki kanit asagida (15)/(16).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from guardians where id='e0510510-0000-0000-0000-000000000002' and deleted_at is null),
  0, 'P9: V2 artik deleted_at is null suzgecinden GECMIYOR (fiziksel silme kaniti)'); -- 13

-- K4 sigorta — org A105'teki TOPLAM guardians satiri hala 3 (V1/V2/V3;
-- soft-delete SATIRI SILMEZ, yalniz deleted_at doldurur).
select results_eq(
  $$select count(*)::int from guardians where organization_id='10510510-0000-0000-0000-000000000001'$$,
  array[3], 'sigorta (K4): org A105 guardians satir sayisi HALA 3 (V1/V2/V3 - soft-delete SATIR SILMEZ)'); -- 14

-- ════════════════════════════════════════════════════════════════════
-- G79 B4 (K5, rapor 79) — guardians_select RLS negatifleri: migration
-- 20260923130000 politikaya `deleted_at is null and` ekledikten SONRA, V2
-- (P1'de silinen) PostgREST/RLS okumasında artik HIC GORUNMEZ — ne owner
-- (org.admin dali) ne de V2'nin KENDI portal user_id'si (user_id=auth.uid()
-- dali) ile. Migration UYGULANMADAN bu iki assert KIRMIZI olmalidir
-- (eski politika deleted_at'e bakmadigindan owner + kendi-user_id ikisi de
-- V2'yi GORUR) — "kirmizi-once" kaniti.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0510510-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select is(
  (select count(*)::int from guardians where id='e0510510-0000-0000-0000-000000000002'),
  0, '(15) owner A105 PostgREST silinmis veliyi (V2) GORMEZ (guardians_select deleted_at suzgeci)'); -- 15
reset role;

-- (16) silinen velinin (V2) kendi portal kullanıcısıyla okuması Y5-4b'de veli
-- üyeliği ve portal kullanıcısıyla birlikte kalktı (numara boş kalır).

select * from finish();
rollback;
