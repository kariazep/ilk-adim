begin;
create extension if not exists pgtap with schema extensions;
select plan(13); -- Y2-2: 17→15 — "trial aboneliği açıldı" ve "trial bitişi ~30 gün sonra" iddiaları kalktı (create_organization_with_setup artık subscriptions satırı yazmaz) · Y5-1: 15→13 — davet tablosunu ve token'ı okuyan iki iddia çıktı; "dönüşte 2 davet token'ı" iddiası "dönüş yalnız organization_id + slug" iddiasına çevrildi (invitations tablosu düştü, girdideki invitations anahtarı yok sayılır)

-- ── Kurulum ─────────────────────────────────────────────────────────
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa7-0000-0000-0000-000000000001','authenticated','authenticated','kurucu@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaaaa7-0000-0000-0000-000000000002','authenticated','authenticated','kurucu2@test.local', now());

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','create_organization_with_setup', array['jsonb'], 'create_organization_with_setup var');
select results_eq($$select count(*)::int from storage.buckets where id='org-logos' and public$$,
  array[1], 'org-logos public bucket var');
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'org_logos_%'$$,
  array[4], 'org-logos için 4 storage policy var (select/insert/update/delete)');

-- ── Anon reddedilir ─────────────────────────────────────────────────
set local role anon;
-- G40 (20260828260000): anon'un EXECUTE'u kalktığı için reddi artık RPC'nin iç rol
-- kapısı (P0001 yetkisiz) DEĞİL ACL veriyor: 42501 permission denied for function
-- create_organization_with_setup. P0001 ile 42501 FARKLI SQLSTATE'tir. RPC'nin iç
-- kapıları bu dosyanın authenticated dalında (assert 5-6, gecersiz_girdi) ayrıca
-- kanıtlıdır — sahte-yeşil riski yoktur.
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"X Okulu","city":"İzmir"}'::jsonb)$$,
  '42501', null, 'anon okul kuramaz (ACL kapısı)');

-- ── Geçersiz girdi ──────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa7-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"  ","city":"İzmir"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'boş ad reddedilir');
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"X Okulu","city":"İzmir","classes":[{"name":"A"}]}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'sınıf var ama academic_year yok → reddedilir');

-- ── Tam kurulum: org + owner + trial + sınıf + davet ────────────────
create temporary table sonuc as
select public.create_organization_with_setup(
  '{"name":"Güneş Anaokulu","city":"İstanbul","phone":"0212 111 22 33","academic_year":"2026-2027",
    "classes":[{"name":"Papatya","age_group":"3-4 yaş","capacity":15},{"name":"Arı"}],
    "invitations":[{"email":"ogr1@test.local"},{"email":"OGR1@test.local"},{"email":"ogr2@test.local"}]}'::jsonb
) as r;

select results_eq($$select (r->>'slug') from sonuc$$, array['gunes-anaokulu'::text], 'slug transliterasyonlu üretildi');
select results_eq(
  $$select role || '|' || status from organization_members
    where organization_id = (select (r->>'organization_id')::uuid from sonuc)
      and user_id='aaaaaaa7-0000-0000-0000-000000000001'$$,
  array['owner|active'::text], 'çağıran owner/active üye oldu');
select results_eq(
  $$select count(*)::int from classes
    where organization_id = (select (r->>'organization_id')::uuid from sonuc) and academic_year='2026-2027'$$,
  array[2], '2 sınıf açıldı (academic_year ortak)');
select is(
  (select array_agg(k order by k) from sonuc, jsonb_object_keys(r) as k),
  array['organization_id','slug']::text[],
  'Y5-1: dönüş yalnız organization_id + slug (girdideki invitations anahtarı yok sayılır)');

-- ── G48: aktif üyeliği olan kullanıcı ikinci okul KURAMAZ ─────────────
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"İkinci Okul","city":"Bursa"}'::jsonb)$$,
  'P0001', 'zaten_uye', 'G48: aktif üyeliği olan kullanıcı ikinci okul kuramaz'); -- 14

-- ── Slug çakışması: ikinci "Güneş Anaokulu" -2 soneki alır ──────────
-- G48: slug çakışması artık İKİNCİ kullanıcıyla ölçülür (ilk kullanıcı zaten üye).
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa7-0000-0000-0000-000000000002","role":"authenticated"}', true);
select results_eq(
  $$select public.create_organization_with_setup('{"name":"Güneş Anaokulu","city":"Ankara"}'::jsonb)->>'slug'$$,
  array['gunes-anaokulu-2'::text], 'slug çakışmasında -2 soneki');

-- ── G48: okulu 'cancelled' olan kullanıcı yeniden okul KURABİLİR ──────
reset role;
update organizations set status = 'cancelled'
 where id = (select (r->>'organization_id')::uuid from sonuc);
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa7-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.create_organization_with_setup('{"name":"Yeni Başlangıç","city":"Ankara"}'::jsonb)$$,
  'G48: iptal edilmiş okulun sahibi yeni okul kurabilir (cancelled istisnası)'); -- 17

select * from finish();
rollback;
