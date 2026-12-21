begin;
create extension if not exists pgtap with schema extensions;
select plan(24); -- Y2-4: 26→25 — D4 çapası (anon için paket kataloğu SELECT) kalktı (paket tablosu düştü); #4 ve #5 organizations'a taşındı · Y5-4: 25→24 — user_locations düştü: #11 yokluk iddiası oldu, #12 (UPDATE yok) karşılıksız kalktı; numaralar yeniden yazılmaz

-- G26 Bölüm 1 — erişim/grant sertleştirmesi bekçileri. Kaynak: docs/plans/
-- 26-kvkk-erisim-kontrolu.md Görev 2-3 + kararlar D3/D4/D5/D6, G08 KVKK
-- denetimi bulgu #14/#15(dar)/#18 (docs/audit/08-kvkk-envanteri.md).
-- Kaynak migration'lar: 20260818110000_g26_truncate_revoke.sql (Bölüm A-B
-- — TRUNCATE revoke + G20 grant hijyeni) ve
-- 20260818120000_g26_kolon_sigortalari.sql (Bölüm C-D — guardians/payments
-- kolon-seviyesi SELECT grant'ı, Görev 3).
--
-- Bölüm C-D (assert 13-25, Görev 3 eki): `guardians.national_id`/
-- `occupation` ve `payments.note`/`received_by` kolonlarının
-- `authenticated` rolünden 42501 ile kapandığının negatifi + her negatifin
-- K4 pozitif eşi (izinli kolonların regresyonsuz okunduğu) +
-- `has_column_privilege` ile rol-bağımsız ACL kanıtı. D3 (kolon DROP
-- EDİLMEDİ, yalnız erişim kapandı), D5 (`invoices`'a bu yöntem
-- UYGULANMADI — karşıt-kanıt: `invoices.note` hâlâ okunabilir) ve D6
-- (`staff_members` kapsam dışı, kod değişikliği yok — bu dosyada ayrı
-- assert gerektirmez) kararları migration yorumunda ve assert 20'de
-- doğrulanır. Y2-4: eski assert 26 (D4 çapası — `anon`'un paket kataloğu
-- SELECT'i) kalktı; paket tablosu düştü ve `anon`'un public şemasında tablo
-- hakkı kalmadı (95_g40_grant_paritesi.sql GRUP 2 bunu kilitler).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in aynı
-- dosyada eşleşen POZİTİFİ var (Bölüm A'nın anon/authenticated TRUNCATE
-- negatifleri, Bölüm B'nin service_role TRUNCATE-korundu pozitifiyle
-- eşleşir; Bölüm B ekinin locations negatifleri her biri kendi pozitif
-- eşiyle bu bölümde birlikte yazılır — user_locations negatifleri tabloyla
-- Y5-4'te kalktı); katalog-tarayan
-- bekçi assert'lerinin (Bölüm A, `pg_tables` döngülü) KÖR-TARAMA
-- SİGORTASI var — taranan küme boş olduğu için "vakumsal doğru"
-- dönmediğinin kanıtı (aşağıdaki -- 3 numaralı assert).
--
-- Bölüm B eki (assert 7-11; Y5-4'e dek 7-12): Opus kod incelemesi önerisiyle eklendi —
-- 20260818110000_g26_truncate_revoke.sql'in Bölüm 2-3'ü (G20 hijyen eki:
-- locations/user_locations'ta (o tarihte) öncül revoke + authenticated/service_role
-- grant'larının aynen geri konması) bu dosyanın ilk sürümünde HİÇ test
-- edilmiyordu; bir sonraki migration grup (3)'ü kaldırsa veya yanlış rol
-- listesi yazsa hiçbir test kırılmazdı. Y5-4: user_locations düştü; o
-- tablonun iki hak iddiası (11, 12) tek yokluk iddiasına (11) indi.
--
-- UUID öneki disiplini (dosya no 68): org
-- '68101010-1010-1010-1010-101010101011', owner
-- 'aaaaaa68-0000-0000-0000-000000000001'. Görev 3 AYNI önekleri kullanacak
-- (guardians/invoices/payments bu org'a eklenecek).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). Minimum ve genişletilebilir fikstür
-- — Görev 3 bu org'a children/guardians/fee_plans/invoices/payments
-- ekleyecek, org tekilliği burada bozulmaz. Kalıp: 60_bulletins_sema.sql
-- Kurulum bölümü.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa68-0000-0000-0000-000000000001','authenticated','authenticated','owner-a68@test.local', now());

insert into organizations (id, name, slug) values
  ('68101010-1010-1010-1010-101010101011','Okul A68','okul-a68-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('68101010-1010-1010-1010-101010101011','aaaaaa68-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — TRUNCATE bekçisi (tablo-listesiz, gelecek sigortası). Kalıp:
-- 66_mfa_aal_politika.sql silindi (Y3-4a) — kalıbın evrensel bekçi iddiası gibi sayı
-- SABİTLENMEZ, katalog döngüsüyle taranır (yeni tablo TRUNCATE ile gelirse bu
-- assert'ler kırmızı döner).
-- ════════════════════════════════════════════════════════════════════

select is(
  (select count(*) from pg_tables t
    where t.schemaname = 'public'
      and has_table_privilege('anon', format('%I.%I', t.schemaname, t.tablename), 'TRUNCATE')),
  0::bigint,
  'anon rolu public semasindaki HICBIR tabloyu TRUNCATE edemez (yeni tablo TRUNCATE ile gelirse bu assert kirmizi doner)');  -- 1

select is(
  (select count(*) from pg_tables t
    where t.schemaname = 'public'
      and has_table_privilege('authenticated', format('%I.%I', t.schemaname, t.tablename), 'TRUNCATE')),
  0::bigint,
  'authenticated rolu public semasindaki HICBIR tabloyu TRUNCATE edemez');  -- 2

-- K4 kör-tarama sigortası (ZORUNLU, 66:143-147 kalıbı) — yukarıdaki iki
-- assert'in boş kümeden geçmediğinin kanıtı.
select ok(
  (select count(*) from pg_tables where schemaname = 'public') > 0,
  'kor-tarama sigortasi: public semasinda tablo sayisi > 0 (yukaridaki iki assert bos kumeden gecmiyor)');  -- 3

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — pozitif eşler (mevcut işleyiş kırılmadı; revoke fazla geniş
-- değil).
-- ════════════════════════════════════════════════════════════════════

-- service_role TRUNCATE'i KORUDU (Bölüm A'nın K4 pozitif eşi). `public.
-- organizations` seçildi (Y2-4: eskiden paket tablosuydu, tablo düştü) —
-- 20260727214711_platform.sql dalgasında yaratıldı ve
-- service_role'a "grant all on all tables in schema public" ile TRUNCATE
-- dahil tam yetki verildi; bu migration yalnız anon/authenticated'tan
-- TRUNCATE aldı, service_role'a dokunmadı.
select is(has_table_privilege('service_role','public.organizations','TRUNCATE'), true,
  'service_role rolu public.organizations i HALA TRUNCATE edebilir (revoke sadece anon/authenticated i hedefledi)');  -- 4

-- authenticated SELECT'i koruyor — TRUNCATE dışındaki yetkiler etkilenmedi.
select is(has_table_privilege('authenticated','public.organizations','SELECT'), true,
  'authenticated rolu public.organizations i HALA SELECT edebilir (yalniz TRUNCATE alindi)');  -- 5

-- Gerçek okuma yaşıyor VE fikstür canlı — owner JWT'siyle fikstür org'u TAM
-- OLARAK 1 satır dönüyor (revoke'lar PostgREST erişimini kırmadı VE
-- auth.users/organizations/organization_members üçlü fikstürü bozulmadı;
-- lives_ok yalnız hata fırlatmadığını kanıtlar, results_eq SONUCUN
-- İÇERİĞİNİ de doğrular). Kalıp: 59_class_memberships.sql:270-290.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa68-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from organizations where id = '68101010-1010-1010-1010-101010101011'$$,
  array[1],
  'gercek okuma: owner-a68 JWT si ile fikstur org u TAM 1 satir donuyor (TRUNCATE revoke u SELECT i kirmadi, fikstur canli)');  -- 6
reset role;

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B EKİ — G20 hijyen eki regresyonu (locations; user_locations Y5-4'te
-- kalktı, yerinde yokluk iddiası (11) durur).
-- 20260818110000_g26_truncate_revoke.sql Bölüm 2 önce public/anon'u
-- kapatır, Bölüm 3 authenticated/service_role grant'larını
-- 20260811100000:135-136 ile BİREBİR geri koyar. Her negatif kendi
-- pozitif eşiyle birlikte (K4).
-- ════════════════════════════════════════════════════════════════════

-- anon locations'ta HİÇBİR yetki taşımıyor (Bölüm 2'nin negatifi) —
-- authenticated'ın aynı tabloda SELECT'i koruduğu pozitif eşle birlikte.
select is(has_table_privilege('anon','public.locations','SELECT'), false,
  'anon rolu public.locations i SELECT edemez (G20 hijyen eki oncul revoke u dogru calisti)');  -- 7

select is(has_table_privilege('authenticated','public.locations','SELECT'), true,
  'authenticated rolu public.locations i SELECT edebilir (Bolum 3 grant i birebir geri koydu)');  -- 8

-- locations: authenticated UPDATE VAR, DELETE YOK (20260811100000:135'in
-- birebir kopyası — "select, insert, update", delete bilerek yok).
select is(has_table_privilege('authenticated','public.locations','UPDATE'), true,
  'authenticated rolu public.locations i UPDATE edebilir (20260811100000:135 ile birebir)');  -- 9

select is(has_table_privilege('authenticated','public.locations','DELETE'), false,
  'authenticated rolu public.locations i DELETE EDEMEZ (delete bilerek grant listesinde yok)');  -- 10

-- Y5-4: user_locations tablosu düştü (kampüs–hesap eşlemesi kalktı). Eski
-- 11 (authenticated DELETE var) yokluk iddiasına çevrildi; eski 12
-- (authenticated UPDATE yok) düşen tablonun hakkıydı, karşılığı yok — kalktı.
select hasnt_table('public','user_locations',
  'Y5-4: public.user_locations tablosu YOK (kampus-hesap eslemesi kalkti)');  -- 11

-- ════════════════════════════════════════════════════════════════════
-- Fikstür eki (Görev 3, postgres rolü — Bölüm B ekinden sonra zaten
-- reset role durumunda). Görev 2'nin org'una (68101010-1010-1010-1010-
-- 101010101011) children/guardians/fee_plans/invoices/payments eklenir.
-- location_id kolonları YAZILMAZ — set_location_default trigger'ı
-- (20260812100000:143-170) org'un tek aktif lokasyonundan ("Merkez",
-- org_default_location trigger'ıyla organizations insert'inde otomatik
-- açıldı) doldurur.
-- ════════════════════════════════════════════════════════════════════

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('68401000-0000-0000-0000-000000000001','68101010-1010-1010-1010-101010101011','Cocuk68','Kolon','2023-01-01');

-- national_id ve occupation BİLEREK DOLU — kapandığının anlamlı kanıtı.
insert into guardians (id, organization_id, full_name, phone, email, address, national_id, occupation) values
  ('68501000-0000-0000-0000-000000000001','68101010-1010-1010-1010-101010101011','Veli68 Kolon','05680000001','veli68@test.local','Test Mah. No:1','12345678901','Ogretmen');

insert into fee_plans (id, organization_id, name, amount, period) values
  ('68601000-0000-0000-0000-000000000001','68101010-1010-1010-1010-101010101011','A68 Tam Gun',5000.00,'monthly');

insert into invoices (id, organization_id, child_id, fee_plan_id, due_date, amount, note) values
  ('68701000-0000-0000-0000-000000000001','68101010-1010-1010-1010-101010101011','68401000-0000-0000-0000-000000000001','68601000-0000-0000-0000-000000000001',current_date + 10,5000.00,'D5 karsit-kaniti icin fatura notu');

-- note ve received_by BİLEREK DOLU — kapandığının anlamlı kanıtı.
-- received_by = fikstür owner'ın auth.users id'si.
insert into payments (id, organization_id, invoice_id, amount, paid_at, received_by, note) values
  ('68801000-0000-0000-0000-000000000001','68101010-1010-1010-1010-101010101011','68701000-0000-0000-0000-000000000001',1000.00,current_date,'aaaaaa68-0000-0000-0000-000000000001','Elden tahsilat notu');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — guardians kolon-grant kanıtı (owner-a68, authenticated).
-- Kalıp: 54_drivers.sql:317-326 (throws_ok 42501 + lives_ok K4 pozitif eşi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa68-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select national_id from guardians where id = '68501000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table guardians',
  'kolon-grant: owner national_id kolonunu SECEMEZ');  -- 13

select throws_ok(
  $$select occupation from guardians where id = '68501000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table guardians',
  'kolon-grant: owner occupation kolonunu SECEMEZ');  -- 14

select lives_ok(
  $$select full_name, phone, email, address from guardians where organization_id = '68101010-1010-1010-1010-101010101011'$$,
  'kolon-grant: izinli kolonlar (full_name/phone/email/address) OKUNABILIR -- regresyon yok');  -- 15

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — payments kolon-grant kanıtı + veli portalı regresyon eşi
-- + D5 karşıt-kanıtı (owner-a68, authenticated — aynı oturum sürüyor).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select note from payments where id = '68801000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table payments',
  'kolon-grant: owner payments.note kolonunu SECEMEZ');  -- 16

select throws_ok(
  $$select received_by from payments where id = '68801000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table payments',
  'kolon-grant: owner payments.received_by kolonunu SECEMEZ');  -- 17

select lives_ok(
  $$select id, amount, paid_at, method from payments where organization_id = '68101010-1010-1010-1010-101010101011'$$,
  'kolon-grant: istemcinin gercek kolon listesi (id/amount/paid_at/method, fees/api.ts:425) OKUNABILIR -- regresyon yok');  -- 18

select lives_ok(
  $$select amount from payments where invoice_id = '68701000-0000-0000-0000-000000000001'$$,
  'kolon-grant: invoices embed''inin okudugu tek kolon (amount, fees/api.ts:171-173) OKUNABILIR -- gomme regresyonu yok');  -- 19

select lives_ok(
  $$select id, due_date, amount, status, note from invoices where organization_id = '68101010-1010-1010-1010-101010101011'$$,
  'D5: invoices''a kolon-revoke UYGULANMADI -- note hala okunabilir (personel ayni rolde okuyor, karar kaydi)');  -- 20

reset role;

-- ════════════════════════════════════════════════════════════════════
-- ACL eşleri (postgres rolünde, rol-bağımsız katalog sorgusu —
-- has_column_privilege). Bölüm C/D'nin RLS-üzeri throws_ok/lives_ok
-- kanıtını, rol seviyesinde ACL kanıtıyla ikiye katlar.
-- ════════════════════════════════════════════════════════════════════

select is(has_column_privilege('authenticated','public.guardians','national_id','SELECT'), false,
  'ACL: authenticated rolu guardians.national_id i SELECT edemez');  -- 21

select is(has_column_privilege('authenticated','public.guardians','full_name','SELECT'), true,
  'ACL: authenticated rolu guardians.full_name i HALA SELECT edebilir (K4 pozitif esi)');  -- 22

select is(has_column_privilege('authenticated','public.payments','note','SELECT'), false,
  'ACL: authenticated rolu payments.note u SELECT edemez');  -- 23

select is(has_column_privilege('authenticated','public.payments','amount','SELECT'), true,
  'ACL: authenticated rolu payments.amount i HALA SELECT edebilir (K4 pozitif esi)');  -- 24

select is(has_column_privilege('service_role','public.guardians','national_id','SELECT'), true,
  'ACL: service_role MUAFIYETI -- national_id i HALA SELECT edebilir (revoke yalniz authenticated i hedefledi)');  -- 25

-- 26) Y2-4: D4 çapası (anon'un paket kataloğu SELECT'i) kalktı — paket tablosu düştü;
-- numaralar yeniden yazılmaz.

select * from finish();
rollback;
