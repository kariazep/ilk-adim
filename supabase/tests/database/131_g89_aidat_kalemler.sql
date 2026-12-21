-- G89 Dalga A — 131_g89_aidat_kalemler.sql. Spec K1-K5; plan Dalga A A8.
-- Kalıp: 129_g88_ice_aktarma_servis_aidat.sql (fikstür + pg_temp yardımcıları
-- + JWT rol geçişi), 108_g46_kayit_belgeleri.sql (aktif_egitim_yili() ile
-- TAKVİM BAĞIMSIZ due_date — 129'un "takvim bombası" dersi AYNEN: hiçbir
-- academic_year/due_date SABİT yazılmaz, hepsi `public.aktif_egitim_yili()`
-- üzerinden türetilir), 83_g30_dekont.sql (pg_policies kanıt kalıbı; kalıbın
-- mfa_aal2_kapisi iddiası silindi (Y3-4a)). Kaynak migration:
-- 20260924150000_g89_aidat_kalemler.sql. UUID öneki '131'.
--
-- Kapsam: fee_adjustments/invoice_items yapı+RLS+ACL · save/delete_fee_
-- adjustment üç kapı + sınırlar · generate_invoices dry_run + kalem hesabı
-- + hepsi-ya-hiç · update_invoice_items · get_registration_form_data
-- ucret.duzeltmeler · org izolasyonu · denetim satırı
-- biçimi (audit_log; Y3-1'de eski izin listesi iddialarının yerine geldi).
begin;
create extension if not exists pgtap with schema extensions;
select plan(64); -- Y5-4b: 68→64 — B6, H3 (teacher) ve I1, I3 (parent) iddiaları ile üç rol dışı üyelik kalktı · Y5-2: 70→68 — invoice_items_guardian_select düştü; I2 (veli olumlusu) ve M2 (politika metni) kalktı · Y3-2a: 74→72 — fee_adjustments ve invoice_items için iki tetikleyici varlık iddiası (#7, #8) çıktı · Y3-4a: 72→70 — iki mfa_aal2_kapisi varlık iddiası (#5, #6) düştü

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1310-0000-0000-0000-000000000001','authenticated','authenticated','owner-a131@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeee1310-0000-0000-0000-000000000001','authenticated','authenticated','owner-b131@test.local', now());

insert into organizations (id, name, slug) values
  ('13100000-0000-0000-0000-000000000001','Okul A131','okul-a131-test'),
  ('13100000-0000-0000-0000-000000000002','Okul B131','okul-b131-test');

insert into organization_members (organization_id, user_id, role) values
  ('13100000-0000-0000-0000-000000000001','aaaa1310-0000-0000-0000-000000000001','owner'),
  ('13100000-0000-0000-0000-000000000002','eeee1310-0000-0000-0000-000000000001','owner');

-- Tek kampüslü iki okul — location_id her yerde trigger'dan (org_default_location).

insert into fee_plans (id, organization_id, name, amount, period, academic_year, is_active) values
  ('13105000-0000-0000-0000-000000000001','13100000-0000-0000-0000-000000000001','Aylik Aidat131',
     5000.00,'monthly', public.aktif_egitim_yili(), true);

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('13103000-0000-0000-0000-000000000001','13100000-0000-0000-0000-000000000001','Rpc','TestCocuk131','2022-01-01'),
  ('13103000-0000-0000-0000-000000000002','13100000-0000-0000-0000-000000000001','Bir','TestCocuk131','2022-01-02'),
  ('13103000-0000-0000-0000-000000000003','13100000-0000-0000-0000-000000000001','Iki','TestCocuk131','2022-01-03'),
  ('13103000-0000-0000-0000-000000000004','13100000-0000-0000-0000-000000000001','Uc','TestCocuk131','2022-01-04'),
  ('13103000-0000-0000-0000-000000000005','13100000-0000-0000-0000-000000000001','Dort','TestCocuk131','2022-01-05'),
  ('13103000-0000-0000-0000-000000000006','13100000-0000-0000-0000-000000000001','Bes','TestCocuk131','2022-01-06');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('13103000-0000-0000-0000-000000000101','13100000-0000-0000-0000-000000000002','OrgB','TestCocuk131','2022-01-01');

insert into guardians (id, organization_id, full_name, phone) values
  ('13104000-0000-0000-0000-000000000001','13100000-0000-0000-0000-000000000001','Veli1 A131','+905000013101'),
  ('13104000-0000-0000-0000-000000000002','13100000-0000-0000-0000-000000000001','Veli2 A131','+905000013102');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000002','13104000-0000-0000-0000-000000000001','anne', true, true),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000003','13104000-0000-0000-0000-000000000002','anne', true, true);

-- fee_adjustments (K1) — C1: indirim %10 (her yıl) + ek_kalem 500 (her yıl) +
-- ek_kalem 999 yılı UYUŞMAYAN (2020-2021, hiçbir zaman cari plan yılıyla
-- eşleşmez — takvimden bağımsız NEGATİF); C2: indirim %10 + ek_kalem 1000
-- (yüzdenin ek kaleme SIÇRAMADIĞINI kanıtlamak için farklı ek tutarı); C3:
-- indirim 6000 (tutar, taban 5000'i aşar → negatif toplam); C4: PASİF
-- ek_kalem (is_active=false → uygulanmaz, "tanımsız çocuk" davranışını da kanıtlar).
insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, academic_year, is_active, created_by) values
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000002','indirim','Kardes Indirimi131','yuzde',10, null, true,'aaaa1310-0000-0000-0000-000000000001'),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000002','ek_kalem','Yemek131','tutar',500, null, true,'aaaa1310-0000-0000-0000-000000000001'),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000002','ek_kalem','EskiYilKalemi131','tutar',999,'2020-2021', true,'aaaa1310-0000-0000-0000-000000000001'),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000003','indirim','Kardes Indirimi131','yuzde',10, null, true,'aaaa1310-0000-0000-0000-000000000001'),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000003','ek_kalem','Servis131','tutar',1000, null, true,'aaaa1310-0000-0000-0000-000000000001'),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000004','indirim','Buyuk Indirim131','tutar',6000, null, true,'aaaa1310-0000-0000-0000-000000000001'),
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000005','ek_kalem','Pasif131','tutar',50, null, false,'aaaa1310-0000-0000-0000-000000000001');

-- Geçici yardımcılar (yalnız bu transaction) — 129_g88 kalıbı.
create function pg_temp.g131_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
-- D1..D3: takvim-bağımsız (aktif_egitim_yili() penceresinin Eyl/Eki/Kas'ı — 108_g46 kalıbı).
-- SECURITY DEFINER ZORUNLU: aktif_egitim_yili() dar duruşla `authenticated`den
-- de revoke edilmiştir (20260903120000:30) — bu yardımcılar `set local role
-- authenticated` altında da çağrılacağından, sahibinin (postgres) hakkıyla
-- çalışmaları gerekir.
create function pg_temp.g131_d1() returns date language sql stable security definer as $$
  select make_date(split_part(public.aktif_egitim_yili(),'-',1)::int, 9, 1) $$;
create function pg_temp.g131_d2() returns date language sql stable security definer as $$
  select make_date(split_part(public.aktif_egitim_yili(),'-',1)::int, 10, 1) $$;
create function pg_temp.g131_d3() returns date language sql stable security definer as $$
  select make_date(split_part(public.aktif_egitim_yili(),'-',1)::int, 11, 1) $$;

-- ════════════════════════════════════════════════════════════════════
-- A — Yapı: tablo/kolon/CHECK/RLS/grant.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','fee_adjustments','fee_adjustments var'); -- 1
select has_table('public','invoice_items','invoice_items var'); -- 2
select is((select relrowsecurity from pg_class where oid='public.fee_adjustments'::regclass), true,
  'fee_adjustments RLS acik'); -- 3
select is((select relrowsecurity from pg_class where oid='public.invoice_items'::regclass), true,
  'invoice_items RLS acik'); -- 4
-- (5), (6) iki mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numaralar boş kalır.

select throws_ok(
  $$insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, created_by)
    values ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000001','baska','x','tutar',10,'aaaa1310-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK: bilinmeyen tur reddedilir'); -- 9
select throws_ok(
  $$insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, created_by)
    values ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000001','indirim','x','baska',10,'aaaa1310-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK: bilinmeyen hesap reddedilir'); -- 10
select throws_ok(
  $$insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, created_by)
    values ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000001','indirim','x','tutar',0,'aaaa1310-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK: deger 0 reddedilir'); -- 11
select throws_ok(
  $$insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, created_by)
    values ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000001','indirim','x','yuzde',101,'aaaa1310-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK: yuzde 100u asamaz'); -- 12
select throws_ok(
  $$insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, created_by)
    values ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000001','ek_kalem','x','yuzde',10,'aaaa1310-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK: ek_kalem yuzde ile birlikte olamaz'); -- 13
select throws_ok(
  $$insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, academic_year, created_by)
    values ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000001','indirim','x','tutar',10,'bozuk',
      'aaaa1310-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK: academic_year bicimi reddedilir'); -- 14
select throws_ok(
  $$insert into invoice_items (organization_id, invoice_id, sira, tur, ad, tutar)
    values ('13100000-0000-0000-0000-000000000001', gen_random_uuid(), 1, 'baska', 'x', 10)$$,
  '23514', null, 'invoice_items: CHECK tur ihlali (satir hic eklenmedigi icin FK''ye hic varilmiyor)'); -- 15
select ok(
  not has_table_privilege('anon', 'public.fee_adjustments', 'SELECT')
  and not has_table_privilege('anon', 'public.invoice_items', 'SELECT'),
  'anon: iki tabloda da SELECT YOK'); -- 16
select ok(
  has_table_privilege('authenticated', 'public.fee_adjustments', 'SELECT')
  and has_table_privilege('authenticated', 'public.invoice_items', 'SELECT'),
  'authenticated: iki tabloda da SELECT VAR (RLS daraltir)'); -- 17
select ok(
  not has_table_privilege('authenticated', 'public.fee_adjustments', 'INSERT')
  and not has_table_privilege('authenticated', 'public.invoice_items', 'INSERT'),
  'authenticated: iki tabloya da DOGRUDAN INSERT YOK (yazma yalniz DEFINER RPC)'); -- 18

-- ════════════════════════════════════════════════════════════════════
-- B — save_fee_adjustment / delete_fee_adjustment (C0 uzerinde, izole).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_save1 as
select public.save_fee_adjustment(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'child_id','13103000-0000-0000-0000-000000000001',
  'tur','indirim','ad','Rpc Indirim131','hesap','tutar','deger',100,
  'academic_year', null, 'is_active', true, 'note', null)) as r;
reset role;

select ok((select r from g131_save1) is not null, 'B1: save_fee_adjustment uuid dondurdu'); -- 19
select results_eq(
  format($$select count(*)::int from audit_log where action='fee_adjustment.saved' and entity_id=%L$$,
    (select r from g131_save1)),
  array[1], 'B2: denetim fee_adjustment.saved satiri VAR'); -- 20

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.save_fee_adjustment(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','child_id','13103000-0000-0000-0000-000000000001',
      'tur','indirim','ad','x','hesap','yuzde','deger',110))$$,
  'P0001','gecersiz_girdi','B3: yuzde 110 -> gecersiz_girdi'); -- 21
select throws_ok(
  $$select public.save_fee_adjustment(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','child_id','13103000-0000-0000-0000-000000000001',
      'tur','ek_kalem','ad','x','hesap','yuzde','deger',10))$$,
  'P0001','gecersiz_girdi','B4: ek_kalem+yuzde -> gecersiz_girdi'); -- 22
select throws_ok(
  $$select public.save_fee_adjustment(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','child_id','13103000-0000-0000-0000-000000000101',
      'tur','indirim','ad','x','hesap','tutar','deger',10))$$,
  'P0001','gecersiz_girdi','B5: baska org cocugu -> gecersiz_girdi'); -- 23
reset role;

-- B6 (24) "ogretmen -> yetkisiz": Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');
select lives_ok(
  format($$select public.delete_fee_adjustment(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','fee_adjustment_id',%L))$$,
    (select r from g131_save1)),
  'B7: delete_fee_adjustment basarili'); -- 25
reset role;

select results_eq(
  format($$select count(*)::int from fee_adjustments where id=%L$$, (select r from g131_save1)),
  array[0], 'B7b: silinen satir artik yok'); -- 26
select results_eq(
  format($$select count(*)::int from audit_log where action='fee_adjustment.deleted' and entity_id=%L$$,
    (select r from g131_save1)),
  array[1], 'B8: denetim fee_adjustment.deleted satiri VAR'); -- 27

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.delete_fee_adjustment(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','fee_adjustment_id', gen_random_uuid()))$$,
  'P0001','bulunamadi','B9: olmayan id -> bulunamadi'); -- 28
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C — generate_invoices: C1 (%10 + ek 500) + C2 (%10 + ek 1000), D1, yazma.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_c1c2_write as
select public.generate_invoices(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'fee_plan_id','13105000-0000-0000-0000-000000000001',
  'due_date', to_char(pg_temp.g131_d1(), 'YYYY-MM-DD'),
  'child_ids', jsonb_build_array('13103000-0000-0000-0000-000000000002','13103000-0000-0000-0000-000000000003')
)) as r;
reset role;

select is(((select r from g131_c1c2_write)->>'created')::int, 2, 'C1: created=2'); -- 29
select is(
  (select amount from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1()),
  5000.00, 'C2: C1 (Bir) amount=5000.00 (5000+500-500)'); -- 30
select is(
  (select count(*)::int from invoice_items where invoice_id=(
     select id from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1())),
  3, 'C3: C1 (Bir) 3 kalem'); -- 31
select is(
  (select array_agg(sira order by sira)::int[] from invoice_items where invoice_id=(
     select id from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1())),
  array[1,2,3], 'C4: C1 (Bir) sira 1..3'); -- 32
select is(
  (select amount from invoices where child_id='13103000-0000-0000-0000-000000000003' and due_date=pg_temp.g131_d1()),
  5500.00, 'C5: C2 (Iki) amount=5500.00 (5000+1000-500)'); -- 33
select is(
  (select tutar from invoice_items where tur='indirim' and invoice_id=(
     select id from invoices where child_id='13103000-0000-0000-0000-000000000003' and due_date=pg_temp.g131_d1())),
  500.00, 'C6: C2 (Iki) indirim tutari 500.00 (600 DEGIL — yuzde ek kaleme SICRAMAZ)'); -- 34
select is(
  (select count(*)::int from invoice_items where ad='EskiYilKalemi131' and invoice_id=(
     select id from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1())),
  0, 'C7: C1 (Bir) academic_year uyusmayan tanim (EskiYilKalemi131) UYGULANMADI'); -- 35

-- ════════════════════════════════════════════════════════════════════
-- D — dry_run + mevcut: C4 (Dort, pasif tanimdan baska hicbir tanimi yok), D2.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_c4_dry1 as
select public.generate_invoices(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'fee_plan_id','13105000-0000-0000-0000-000000000001',
  'due_date', to_char(pg_temp.g131_d2(), 'YYYY-MM-DD'),
  'child_ids', jsonb_build_array('13103000-0000-0000-0000-000000000005'),
  'dry_run', true
)) as r;
reset role;

select is(((select r from g131_c4_dry1)->'satirlar'->0->>'mevcut')::boolean, false, 'D1: onizleme oncesi mevcut=false'); -- 36
select is(jsonb_array_length((select r from g131_c4_dry1)->'satirlar'->0->'kalemler'), 1,
  'D2: C4 (Dort) tanimsiz/pasif -> tek aidat kalemi'); -- 37
select is(((select r from g131_c4_dry1)->'satirlar'->0->>'toplam')::numeric, 5000.00, 'D3: C4 toplam=5000.00 (yalniz taban)'); -- 38
select is(
  (select count(*)::int from invoices where due_date=pg_temp.g131_d2()),
  0, 'D3b: dry_run HICBIR fatura yazmadi'); -- 39

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_c4_write as
select public.generate_invoices(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'fee_plan_id','13105000-0000-0000-0000-000000000001',
  'due_date', to_char(pg_temp.g131_d2(), 'YYYY-MM-DD'),
  'child_ids', jsonb_build_array('13103000-0000-0000-0000-000000000005')
)) as r;
reset role;

select is(((select r from g131_c4_write)->>'created')::int, 1, 'D4: C4 gercek yazma created=1'); -- 40
select is((select count(*)::int from invoices where due_date=pg_temp.g131_d2()), 1, 'D5: due_date D2 icin tam 1 fatura'); -- 41

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_c4_dry2 as
select public.generate_invoices(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'fee_plan_id','13105000-0000-0000-0000-000000000001',
  'due_date', to_char(pg_temp.g131_d2(), 'YYYY-MM-DD'),
  'child_ids', jsonb_build_array('13103000-0000-0000-0000-000000000005'),
  'dry_run', true
)) as r;
reset role;

select is(((select r from g131_c4_dry2)->'satirlar'->0->>'mevcut')::boolean, true, 'D6: gercek yazma SONRASI mevcut=true'); -- 42

-- ════════════════════════════════════════════════════════════════════
-- E — hepsi-ya-hic: C1+C2+C3 (Uc'nin indirimi 6000 > taban) tek cagrida, D3.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');
select throws_ok(
  format($$select public.generate_invoices(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001',
      'fee_plan_id','13105000-0000-0000-0000-000000000001',
      'due_date', %L,
      'child_ids', jsonb_build_array('13103000-0000-0000-0000-000000000002','13103000-0000-0000-0000-000000000003','13103000-0000-0000-0000-000000000004')))$$,
    to_char(pg_temp.g131_d3(), 'YYYY-MM-DD')),
  'P0001','tutar_negatif','E1: Uc(indirim 6000) negatif -> tutar_negatif'); -- 43
reset role;

select is((select count(*)::int from invoices where due_date=pg_temp.g131_d3()), 0,
  'E2: hepsi-ya-hic — Bir/Iki de dahil HICBIR fatura yazilmadi'); -- 44

-- ════════════════════════════════════════════════════════════════════
-- F — update_invoice_items.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_upd1 as
select public.update_invoice_items(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'invoice_id', (select id from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1()),
  'kalemler', jsonb_build_array(jsonb_build_object('tur','aidat','ad','Aylik Aidat131','tutar',4500))
)) as r;
reset role;

select is(((select r from g131_upd1)->>'amount')::numeric, 4500.00, 'F1: update_invoice_items amount=4500.00 dondu'); -- 45
select is(
  (select amount from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1()),
  4500.00, 'F2: invoices.amount 4500.00ye guncellendi'); -- 46
select is(
  (select count(*)::int from invoice_items where invoice_id=(
     select id from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1())),
  1, 'F3: invoice_items artik tek satir'); -- 47
select is(
  (select count(*)::int from audit_log where action='invoice.items_updated' and entity_id=(
     select id from invoices where child_id='13103000-0000-0000-0000-000000000002' and due_date=pg_temp.g131_d1())),
  1, 'F4: denetim invoice.items_updated VAR'); -- 48

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_pay1 as
select public.record_payment(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'invoice_id', (select id from invoices where child_id='13103000-0000-0000-0000-000000000003' and due_date=pg_temp.g131_d1()),
  'amount', 1000, 'paid_at', to_char(pg_temp.g131_d1(), 'YYYY-MM-DD'), 'method', 'cash'
)) as r;
reset role;

select ok((select r from g131_pay1)->>'status' is not null, 'F5: record_payment (C2/Iki) basarili'); -- 49

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');
select throws_ok(
  format($$select public.update_invoice_items(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','invoice_id',%L,
      'kalemler', jsonb_build_array(jsonb_build_object('tur','aidat','ad','x','tutar',100))))$$,
    (select id from invoices where child_id='13103000-0000-0000-0000-000000000003' and due_date=pg_temp.g131_d1())),
  'P0001','duzenlenemez','F6: odemeli fatura -> duzenlenemez'); -- 50
select throws_ok(
  format($$select public.update_invoice_items(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','invoice_id',%L,
      'kalemler', jsonb_build_array(jsonb_build_object('tur','ek_kalem','ad','x','tutar',100))))$$,
    (select id from invoices where child_id='13103000-0000-0000-0000-000000000005' and due_date=pg_temp.g131_d2())),
  'P0001','gecersiz_girdi','F7: aidat kalemsiz -> gecersiz_girdi'); -- 51
select throws_ok(
  format($$select public.update_invoice_items(jsonb_build_object(
      'organization_id','13100000-0000-0000-0000-000000000001','invoice_id',%L,
      'kalemler', (select jsonb_agg(jsonb_build_object('tur','ek_kalem','ad','x'||g,'tutar',1))
                   from generate_series(1,20) g) || jsonb_build_array(jsonb_build_object('tur','aidat','ad','a','tutar',1))))$$,
    (select id from invoices where child_id='13103000-0000-0000-0000-000000000005' and due_date=pg_temp.g131_d2())),
  'P0001','gecersiz_girdi','F8: 21 kalem -> gecersiz_girdi'); -- 52
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G — kalemsiz ESKI fatura + record_payment (K2: geri doldurma YOK, akis bozulmaz).
-- ════════════════════════════════════════════════════════════════════
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status) values
  ('13100000-0000-0000-0000-000000000001','13103000-0000-0000-0000-000000000006','13105000-0000-0000-0000-000000000001',
   pg_temp.g131_d1(), 1000.00, 'pending');

set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_pay_legacy as
select public.record_payment(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'invoice_id', (select id from invoices where child_id='13103000-0000-0000-0000-000000000006'),
  'amount', 1000, 'paid_at', to_char(pg_temp.g131_d1(), 'YYYY-MM-DD'), 'method', 'cash'
)) as r;
reset role;

select is((select r from g131_pay_legacy)->>'status', 'paid', 'G1: kalemsiz eski faturada odeme basarili, status=paid'); -- 53
select is(
  (select status from invoices where child_id='13103000-0000-0000-0000-000000000006'),
  'paid', 'G2: invoices.status paid (kalemsiz fatura akisi BOZULMADI)'); -- 54

-- ════════════════════════════════════════════════════════════════════
-- H — org izolasyonu: org-B kurucusu org-A tanimini/kalemini GOREMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('eeee1310-0000-0000-0000-000000000001');
select is(
  (select count(*)::int from fee_adjustments where organization_id='13100000-0000-0000-0000-000000000001'),
  0, 'H1: org-B kurucusu org-A fee_adjustments GOREMEZ'); -- 55
select is(
  (select count(*)::int from invoice_items where organization_id='13100000-0000-0000-0000-000000000001'),
  0, 'H2: org-B kurucusu org-A invoice_items GOREMEZ'); -- 56
reset role;

-- H3 (57) "ogretmen invoice_items GOREMEZ": Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- ════════════════════════════════════════════════════════════════════
-- I — veli gorunurlugu: I1 (58) ve I3 (60) Y5-4b'de parent üyelikleriyle
--     birlikte kalktı; I2 Y5-2'de kalkmıştı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- J — get_registration_form_data ucret.duzeltmeler (K5).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g131_jwt('aaaa1310-0000-0000-0000-000000000001');

create temp table g131_form1 as
select public.get_registration_form_data(jsonb_build_object(
  'organization_id','13100000-0000-0000-0000-000000000001',
  'form','veli-sozlesmesi',
  'child_ids', jsonb_build_array('13103000-0000-0000-0000-000000000002')
)) as r;
reset role;

select is(
  jsonb_array_length((select r from g131_form1)->'cocuklar'->0->'ucret'->'duzeltmeler'),
  2, 'J1: ucret.duzeltmeler 2 satir (indirim + ek_kalem; yil uyusmayan HARIC)'); -- 61

-- ════════════════════════════════════════════════════════════════════
-- K — ACL: uc yeni fonksiyon authenticated VAR, anon YOK.
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('authenticated','public.save_fee_adjustment(jsonb)','execute'), true,
  'K1: authenticated save_fee_adjustment CAGIRABILIR'); -- 62
select is(has_function_privilege('anon','public.save_fee_adjustment(jsonb)','execute'), false,
  'K2: anon save_fee_adjustment CAGIRAMAZ'); -- 63
select is(has_function_privilege('authenticated','public.delete_fee_adjustment(jsonb)','execute'), true,
  'K3: authenticated delete_fee_adjustment CAGIRABILIR'); -- 64
select is(has_function_privilege('anon','public.delete_fee_adjustment(jsonb)','execute'), false,
  'K4: anon delete_fee_adjustment CAGIRAMAZ'); -- 65
select is(has_function_privilege('authenticated','public.update_invoice_items(jsonb)','execute'), true,
  'K5: authenticated update_invoice_items CAGIRABILIR'); -- 66
select is(has_function_privilege('anon','public.update_invoice_items(jsonb)','execute'), false,
  'K6: anon update_invoice_items CAGIRAMAZ'); -- 67

-- ════════════════════════════════════════════════════════════════════
-- L — uc yeni eylemin audit_log satir bicimi. Y3-1: urun sahibi paneli sokuldu; eski izin
-- listesi kardinalite ve uyelik iddialari (L1-L4) ayni sayida audit_log iddiasina cevrildi
-- (o kosuda plan sayisi degismedi). B2/B8/F4 yalniz satirin VARLIGINI sinar; bunlar diff anahtar kumesini ve
-- organization_id'yi sinar.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select bool_and((select array_agg(k order by k) from jsonb_object_keys(a.diff) k)
                   = array['academic_year','child_id','deger','hesap','tur'])
     from audit_log a
    where a.action = 'fee_adjustment.saved' and a.organization_id = '13100000-0000-0000-0000-000000000001'),
  true, 'L1: fee_adjustment.saved diff anahtarlari {child_id,tur,hesap,deger,academic_year}'); -- 68
select is(
  (select bool_and((select array_agg(k order by k) from jsonb_object_keys(a.diff) k)
                   = array['child_id','tur'])
     from audit_log a
    where a.action = 'fee_adjustment.deleted' and a.organization_id = '13100000-0000-0000-0000-000000000001'),
  true, 'L2: fee_adjustment.deleted diff anahtarlari {child_id,tur}'); -- 69
select is(
  (select bool_and((select array_agg(k order by k) from jsonb_object_keys(a.diff) k)
                   = array['eski_tutar','invoice_id','kalem_adedi','yeni_tutar'])
     from audit_log a
    where a.action = 'invoice.items_updated' and a.organization_id = '13100000-0000-0000-0000-000000000001'),
  true, 'L3: invoice.items_updated diff anahtarlari {invoice_id,eski_tutar,yeni_tutar,kalem_adedi}'); -- 70
select ok(
  (select count(*) filter (where a.organization_id = '13100000-0000-0000-0000-000000000001') >= 3
      and count(*) filter (where a.organization_id is distinct from '13100000-0000-0000-0000-000000000001') = 0
     from audit_log a
    where a.action in ('fee_adjustment.saved', 'fee_adjustment.deleted', 'invoice.items_updated')),
  'L4: uc eylemin tum audit_log satirlari okul kimligiyle yazildi (>= 3 satir, baska okul 0)'); -- 71

-- ════════════════════════════════════════════════════════════════════
-- M — YAPISAL policy assert'leri (Dalga A Opus ORTA devri): mutasyon (d)
-- `alter policy invoice_items_select on public.invoice_items using (true)`
-- H3/I2/I3 satır sayılarını DEĞİŞTİRMİYORDU — `invoice_items_kisit_kapisi`
-- (RESTRICTIVE) bağımsız reddettiğinden izolasyon davranışta bozulmuyor,
-- ama `invoice_items_select`in KENDİ metni (fees.manage kapısı) artık
-- ANLAMSIZ olsa bile mevcut satır-sayısı testleri bunu YAKALAMIYORDU. Bu üç
-- assert `pg_policies` metnini DOĞRUDAN ölçer — 83_g30_dekont.sql Soft-delete bölümü
-- İLE AYNI `results_eq(count(*)::int, array[1], ...)` kalıbı: policy
-- yoksa/metin değişmişse count 0 döner, beklenen array[1] İLE eşleşmez,
-- assert FAIL eder (fail-closed — sessizce geçmez).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='public' and tablename='invoice_items'
     and policyname='invoice_items_select' and qual like '%role_can%' and qual like '%fees.manage%'$$,
  array[1], 'M1: invoice_items_select qual role_can VE fees.manage icerir'); -- 72
-- Y5-2: M2 (invoice_items_guardian_select metni) politikayla birlikte kalktı.
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='public' and tablename='invoice_items'
     and policyname='invoice_items_kisit_kapisi' and permissive='RESTRICTIVE'$$,
  array[1], 'M3: invoice_items_kisit_kapisi permissive=RESTRICTIVE'); -- 74

select * from finish();
rollback;
