-- G78 Dalga B — 122_g78_onboarding_ayarlari.sql. Kaynak: docs/superpowers/
-- plans/2026-09-22-g78-urun-devirleri.md K18 + "Dalga B" Sonnet-B kartı BB6b.
-- Migration: supabase/migrations/20260923110000_g78_onboarding_organization_
-- settings.sql (AYNI dalga, ayrı dosya — bu dosya `create_organization_with_
-- setup`ın organization_settings satırı AÇTIĞINI varsayar).
--
-- Fikstür kalıbı: 07_onboarding.sql (auth.users → set local role
-- authenticated + set_config('request.jwt.claims', …) → RPC çağrısı temporary
-- table'a).
--
-- ⚠ K4 (sahte-yeşil) kuralı: assert (2) "academic_year verilmeyince
-- cari_egitim_yili()'ye eşit" iddiasını DOĞRUDAN `cari_egitim_yili(org2)`
-- çağırarak ÖLÇMEZ — o fonksiyon organization_settings satırı VARSA (org2'nin
-- ARTIK vardır) onu OKUYUP geri döner, kendi kendine eşitlik trivial (sahte-
-- yeşil) olurdu. Bunun yerine BAĞIMSIZ bir "problama" örgütü (P, hiç
-- onboarding'den GEÇMEMİŞ, organization_settings satırı YOK) kurulur; P'nin
-- üyesi U3 `cari_egitim_yili(P)` çağırarak GÜNÜN Ağustos-türetilmiş değerini
-- (aynı transaction → aynı `now()`) bağımsızca hesaplar, bu değer org2'nin
-- satırıyla KARŞILAŞTIRILIR.
--
-- Fikstür kimlikleri (UUID öneki aaaaaa78-0000-0000-0000-00000000000N):
--   U1 (…0001) — org1'i `academic_year:"2026-2027"` + 1 sınıfla kurar.
--   U2 (…0002) — org2'yi `academic_year` VERMEDEN, sınıfsız kurar.
--   U3 (…0003) — probe org P'nin (78030303-…) DOĞRUDAN (RPC'siz) kurulan
--     owner+active üyesi; P'nin organization_settings satırı YOK.

begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

reset role;
select set_config('request.jwt.claims','',true);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa78-0000-0000-0000-000000000001','authenticated','authenticated','onb1-g78@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaaa78-0000-0000-0000-000000000002','authenticated','authenticated','onb2-g78@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaaa78-0000-0000-0000-000000000003','authenticated','authenticated','proba-g78@test.local', now());

-- Probe org P — DOĞRUDAN insert (onboarding RPC'si ÇAĞRILMAZ), organization_
-- settings satırı YOK; U3 owner+active üyesi.
insert into organizations (id, name, slug, city, status) values
  ('78030303-0303-0303-0303-030303030303','G78 Proba Okulu','g78-proba-okulu-test','İzmir','active');
insert into organization_members (organization_id, user_id, role, status) values
  ('78030303-0303-0303-0303-030303030303','aaaaaa78-0000-0000-0000-000000000003','owner','active');

set local role authenticated;

-- U1 — academic_year verilmiş onboarding.
select set_config('request.jwt.claims','{"sub":"aaaaaa78-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temporary table sonuc1 as
select public.create_organization_with_setup(
  '{"name":"G78 Onboard Bir","city":"Ankara","academic_year":"2026-2027",
    "classes":[{"name":"G78 Sinif"}]}'::jsonb
) as r;

-- (1) academic_year verilmiş → organization_settings satırı VAR ve eşit.
select results_eq(
  $$select current_academic_year from organization_settings
    where organization_id = (select (r->>'organization_id')::uuid from sonuc1)$$,
  array['2026-2027'::text],
  'G78: academic_year verilmis onboarding sonrasi organization_settings satiri o yila esit'); -- 1

-- (3) updated_by = kurucunun user id'si (U1).
select results_eq(
  $$select updated_by from organization_settings
    where organization_id = (select (r->>'organization_id')::uuid from sonuc1)$$,
  array['aaaaaa78-0000-0000-0000-000000000001'::uuid],
  'G78: organization_settings.updated_by kurucu (U1)'); -- 2

-- U2 — academic_year VERİLMEDEN (sınıfsız) onboarding.
select set_config('request.jwt.claims','{"sub":"aaaaaa78-0000-0000-0000-000000000002","role":"authenticated"}', true);
create temporary table sonuc2 as
select public.create_organization_with_setup(
  '{"name":"G78 Onboard Iki","city":"Bursa"}'::jsonb
) as r;

-- U3 — probe org P'nin BAĞIMSIZ (organization_settings'siz) türetimi, AYNI
-- transaction'da AYNI `now()` ile (dosya başı K4 notuna bkz.).
select set_config('request.jwt.claims','{"sub":"aaaaaa78-0000-0000-0000-000000000003","role":"authenticated"}', true);
create temporary table beklenen_yil as
select public.cari_egitim_yili('78030303-0303-0303-0303-030303030303'::uuid) as yil;

-- Karşılaştırma superuser altında (RLS dışı — U3 org2'nin üyesi DEĞİL,
-- org2'nin satırını RLS altında okuyamazdı; temporary table'lar RLS'e tabi
-- değildir, önceki adımlarda oraya yazılan değerler burada serbestçe okunur).
reset role;

-- (2) academic_year verilmemiş → cari_egitim_yili(org)'un BAĞIMSIZ türetimiyle eşit.
select results_eq(
  $$select os.current_academic_year
    from organization_settings os, sonuc2
    where os.organization_id = (sonuc2.r->>'organization_id')::uuid$$,
  $$select yil from beklenen_yil$$,
  'G78: academic_year verilmemis onboarding sonrasi cari_egitim_yili() turetimiyle esit (koşum gunune bagimsiz karsilastirma)'); -- 3

select * from finish();
rollback;
