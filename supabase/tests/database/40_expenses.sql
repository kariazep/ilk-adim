-- Dalga 4 (operasyon) Görev 9 — expenses + save_expense/delete_expense/
-- get_finance_summary testleri. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-
-- operasyon/gorev-9-brief.md (Görev 9 Adım 2, assert listesi AYNEN) + iskelet:
-- 39_service_routes.sql (iki-org + ÜÇ KAPI + FOR UPDATE akışı emsali) +
-- 14_payments_overdue.sql (invoices/payments fikstür kalıbı).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/40_expenses.sql" (son
-- dosya 39_service_routes.sql idi).
--
-- Fikstür tarih stratejisi: get_finance_summary fikstürü SABİT bir tarih
-- aralığında (2025-01-01..2025-02-28) kurulur — İstanbul-fikstür dersi AYNEN
-- (now()'a göre oynaklık YOK, pgTAP'in eşitlik assert'leri deterministik
-- kalmalı). save_expense/delete_expense RPC testlerinin ürettiği satırlar
-- BİLEREK bu aralığın DIŞINDA bir tarihte (2026-01-01) kurulur — RPC testleri
-- sırasında oluşturulan/silinen kayıtların get_finance_summary'nin toplam/
-- aylık/kategori hesaplarına SIZMAMASI için (test-sırası bağımsızlığı).
--
-- G99: save_expense artık `kalem` ister (grup kalemden türer, `category` anahtarı
-- okunmaz); bu dosyadaki RPC çağrıları geçerli bir gider kalemi taşır, plan(60) ve
-- fikstür insert'leri değişmedi (kalem kuralları 137_g99_gelir_gider_kolonlar.sql'dedir).

begin;
create extension if not exists pgtap with schema extensions;
select plan(53); -- Y5-4b: 60→53 — teacher A40 ve veli A40'ın yedi iddiası (14, 15, 21, 22, 41, 48, 49) iki hesabın fikstürüyle çıktı

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A40: owner, admin yok (owner yeterli — service_routes/staff_members
--   emsali de yalnız owner'ı test eder, policy owner/admin simetrik)
--   (Y5-4b: teacher ve parent fikstürü çıktı).
-- Org B40: owner (izolasyon hedefi) — kendi çocuğu/faturası/gideri.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa40-0000-0000-0000-000000000001','authenticated','authenticated','owner-a40@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd40-0000-0000-0000-000000000001','authenticated','authenticated','owner-b40@test.local', now());

insert into organizations (id, name, slug) values
  ('40101010-1010-1010-1010-101010101011','Okul A40','okul-a40-test'),
  ('40101010-1010-1010-1010-101010101012','Okul B40','okul-b40-test');

insert into organization_members (organization_id, user_id, role) values
  ('40101010-1010-1010-1010-101010101011','aaaaaa40-0000-0000-0000-000000000001','owner'),
  ('40101010-1010-1010-1010-101010101012','dddddd40-0000-0000-0000-000000000001','owner');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('40401000-0000-0000-0000-000000000001','40101010-1010-1010-1010-101010101011','Cocuk40','Bir','2023-01-01'),
  ('40401000-0000-0000-0000-000000000002','40101010-1010-1010-1010-101010101012','Cocuk40','Iki','2023-02-02');

-- ── get_finance_summary fikstürü (invoices/payments/expenses, org A40,
--    SABİT aralık 2025-01-01..2025-02-28) ──────────────────────────────
-- inv1: Ocak, TAM ödenmiş (paid) — 1000.00.
-- inv2: Ocak, KISMİ ödenmiş (partial) — 500.00 (200.00 ödendi).
-- inv3: Şubat, ÖDENMEMİŞ (pending) — 300.00.
-- inv4: Şubat, İPTAL (cancelled) — 400.00 (tahsilat_orani PAYDASINA GİRMEZ).
-- inv5: Mart (ARALIK DIŞI), paid — 999.00 (hem gelir hem tahsilat_orani'ndan
--   HARİÇ olduğunu kanıtlamak için).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('40801000-0000-0000-0000-000000000001','40101010-1010-1010-1010-101010101011','40401000-0000-0000-0000-000000000001','2025-01-10',1000.00,'paid'),
  ('40801000-0000-0000-0000-000000000002','40101010-1010-1010-1010-101010101011','40401000-0000-0000-0000-000000000001','2025-01-20',500.00,'partial'),
  ('40801000-0000-0000-0000-000000000003','40101010-1010-1010-1010-101010101011','40401000-0000-0000-0000-000000000001','2025-02-05',300.00,'pending'),
  ('40801000-0000-0000-0000-000000000004','40101010-1010-1010-1010-101010101011','40401000-0000-0000-0000-000000000001','2025-02-10',400.00,'cancelled'),
  ('40801000-0000-0000-0000-000000000005','40101010-1010-1010-1010-101010101011','40401000-0000-0000-0000-000000000001','2025-03-01',999.00,'paid');

insert into payments (id, organization_id, invoice_id, amount, paid_at, method, received_by) values
  ('40901000-0000-0000-0000-000000000001','40101010-1010-1010-1010-101010101011','40801000-0000-0000-0000-000000000001',1000.00,'2025-01-12','cash','aaaaaa40-0000-0000-0000-000000000001'),
  ('40901000-0000-0000-0000-000000000002','40101010-1010-1010-1010-101010101011','40801000-0000-0000-0000-000000000002',200.00,'2025-01-22','cash','aaaaaa40-0000-0000-0000-000000000001'),
  ('40901000-0000-0000-0000-000000000003','40101010-1010-1010-1010-101010101011','40801000-0000-0000-0000-000000000005',999.00,'2025-03-02','cash','aaaaaa40-0000-0000-0000-000000000001');

-- exp_s1: Ocak, mutfak-gida, 800.00. exp_s2: Şubat, fatura-kira, 300.00.
-- exp_s3: Şubat, mutfak-gida, 200.00 (exp_s1 İLE AYNI kategori — kategori
-- toplamının BİRLEŞTİĞİNİ kanıtlar: 800+200=1000). exp_s4: Mart (ARALIK
-- DIŞI), diger, 50.00. exp_s5: Ocak, kirtasiye-egitim, 999.00 — BAŞTAN
-- SİLİK (deleted_at dolu) — silik satırın gider toplamına/kategori
-- dağılımına HİÇ GİRMEDİĞİNİ kanıtlar.
insert into expenses (id, organization_id, description, amount, category, expense_date, deleted_at) values
  ('40601000-0000-0000-0000-000000000001','40101010-1010-1010-1010-101010101011','Ocak market','800.00','mutfak-gida','2025-01-05',null),
  ('40601000-0000-0000-0000-000000000002','40101010-1010-1010-1010-101010101011','Subat elektrik','300.00','fatura-kira','2025-02-15',null),
  ('40601000-0000-0000-0000-000000000003','40101010-1010-1010-1010-101010101011','Subat market','200.00','mutfak-gida','2025-02-20',null),
  ('40601000-0000-0000-0000-000000000004','40101010-1010-1010-1010-101010101011','Mart digitem (aralik disi)','50.00','diger','2025-03-05',null),
  ('40601000-0000-0000-0000-000000000005','40101010-1010-1010-1010-101010101011','Silik kirtasiye','999.00','kirtasiye-egitim','2025-01-10',now());

-- expTargetA: save/delete RPC testlerinin hedefi — ARALIK DIŞI (2026) tarihli,
-- summary hesaplarına SIZMAZ.
insert into expenses (id, organization_id, description, amount, category, expense_date) values
  ('40701000-0000-0000-0000-000000000001','40101010-1010-1010-1010-101010101011','Guncellenecek gider','111.11','diger','2026-01-01');

-- expB1: org B40'ın KENDİ gideri — RLS izolasyon simetrisi için.
insert into expenses (id, organization_id, description, amount, category, expense_date) values
  ('40701000-0000-0000-0000-000000000002','40101010-1010-1010-1010-101010101012','Org B gideri','222.22','diger','2026-01-01');

-- ════════════════════════════════════════════════════════════════════
-- (1)-(9) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','expenses','expenses tablosu var');                                                                     -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='expenses'),
  true, 'expenses RLS açık');                                                                                                      -- 2
select has_column('public','expenses','organization_id','organization_id kolonu var');                                            -- 3
select has_column('public','expenses','description','description kolonu var');                                                    -- 4
select has_column('public','expenses','amount','amount kolonu var');                                                               -- 5
select has_column('public','expenses','category','category kolonu var');                                                          -- 6
select has_column('public','expenses','expense_date','expense_date kolonu var');                                                   -- 7
select has_column('public','expenses','deleted_at','deleted_at kolonu var');                                                       -- 8
select has_column('public','expenses','created_at','created_at kolonu var');                                                       -- 9

-- ════════════════════════════════════════════════════════════════════
-- (10)-(12) CHECK kısıtları: kategori sabit dizisi + tutar sınırları.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('40101010-1010-1010-1010-101010101011','Test','100.00','gecersiz-kategori','2026-01-01')$$,
  '23514', null, 'check: geçersiz kategori (expenses_category_check) reddedilir');                                                 -- 10
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('40101010-1010-1010-1010-101010101011','Test','0.00','diger','2026-01-01')$$,
  '23514', null, 'check: amount=0 (expenses_amount_check) reddedilir');                                                            -- 11
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('40101010-1010-1010-1010-101010101011','Test','1000000.00','diger','2026-01-01')$$,
  '23514', null, 'check: 1.000.000 (999999.99 tavanının üstü, expenses_amount_check) reddedilir');                                 -- 12

-- ════════════════════════════════════════════════════════════════════
-- (13)-(17) RLS SELECT — yalnız owner/admin (TASARIM KARARI 2; fees.sql
-- invoices/payments İLE AYNI kapsam).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from expenses where organization_id='40101010-1010-1010-1010-101010101011'$$,
  array[5], 'RLS: owner org-A40''ün BEŞ silik-olmayan giderini görür (exp_s1-4 + expTargetA, exp_s5 SİLİK hariç)');                -- 13
reset role;

-- (14), (15) Y5-4b: öğretmen ve veli görmezlik iddiaları rol dışı üyelikle birlikte çıktı.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from expenses where organization_id='40101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B40 kendi org''unun giderini görür (simetri)');                                                            -- 16
select results_eq(
  $$select count(*)::int from expenses where organization_id='40101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B40 org-A40''ın giderlerini GÖRMEZ (çapraz-kiracı izolasyon)');                                            -- 17
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (18)-(20) Değişmezlik: yazma yolu yalnız RPC'ler.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('40101010-1010-1010-1010-101010101011','Test','100.00','diger','2026-01-01')$$,
  '42501', 'permission denied for table expenses',
  'değişmezlik: owner bile expenses''e doğrudan INSERT edemez (grant seviyesinde)');                                               -- 18
select throws_ok(
  $$update expenses set amount = 500.00 where id = '40701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table expenses',
  'değişmezlik: owner bile expenses''i doğrudan UPDATE edemez (grant seviyesinde)');                                               -- 19
select throws_ok(
  $$delete from expenses where id = '40701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table expenses',
  'değişmezlik: owner bile expenses''ten doğrudan DELETE edemez (grant seviyesinde)');                                             -- 20
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC'ler — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- ── save_expense ────────────────────────────────────────────────────

-- (21), (22) Y5-4b: öğretmen ve veli rol kapısı iddiaları rol dışı üyelikle birlikte çıktı.

-- (23)-(33) KAPI 3 (girdi) — owner A40 bağlamında.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- G99: kalem eklendi (diger-gider) — açıklama kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"","amount":100,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: boş description gecersiz_girdi ile reddedilir');                                                              -- 23

-- G99: kalem eklendi (diger-gider) — açıklama uzunluk kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  format($$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', %L, 'amount', 100, 'category', 'diger', 'kalem', 'diger-gider', 'expenseDate', '2026-01-01'))$$,
    repeat('a', 201)),
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: 201 karakterlik description gecersiz_girdi ile reddedilir');                                                  -- 24

-- G99: kategori kapısı kalktı; yerindeki kalem kapısını hedefler (kalemsiz bırakıldı) — ad buna uyarlandı.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":100,"expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: kalem eksik gecersiz_girdi ile reddedilir (kategori kapısının yerindeki kalem kapısı)');                                                               -- 25

-- G99: kategori kapısı kalktı; yemek-icecek artık KALEM anahtarı olarak gönderilir (katalogda yok) — ad kalem kapısına uyarlandı.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":100,"category":"yemek-icecek","kalem":"yemek-icecek","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: katalogda olmayan kalem gecersiz_girdi ile reddedilir (kalem kapısı)');                            -- 26

-- G99: kalem eklendi (diger-gider) — amount kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: amount eksik (anahtar YOK) gecersiz_girdi ile reddedilir');                                                   -- 27

-- G99: kalem eklendi (diger-gider) — amount kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":"yuz","category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: amount JSON string ("yuz") gecersiz_girdi ile reddedilir (jsonb_typeof fail-closed)');                        -- 28

-- G99: kalem eklendi (diger-gider) — amount kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":null,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: amount JSON null (açık null, anahtar VAR) gecersiz_girdi ile reddedilir (TASARIM KARARI 6 — G6/G7 dersi)');   -- 29

-- G99: kalem eklendi (diger-gider) — amount kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":0,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: amount=0 gecersiz_girdi ile reddedilir');                                                                     -- 30

-- G99: kalem eklendi (diger-gider) — amount kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":1000000,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: amount=1.000.000 (999999.99 tavanının üstü) gecersiz_girdi ile reddedilir');                                  -- 31

-- G99: kalem eklendi (diger-gider) — tarih kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":100,"category":"diger","kalem":"diger-gider"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: expenseDate eksik gecersiz_girdi ile reddedilir');                                                            -- 32

-- G99: kalem eklendi (diger-gider) — tarih biçim kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":100,"category":"diger","kalem":"diger-gider","expenseDate":"gecersiz-tarih"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: biçimsiz expenseDate gecersiz_girdi ile reddedilir (ham 22007 sızdırmaz)');                                   -- 33

-- (34) Başarı: owner YENİ gider kaydeder — uuid döner.
do $$
declare
  v_id uuid;
begin
  -- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (insert'e ulaşmak) değişmedi.
  -- G99: kalem eklendi (bina-onarim → grup bakim-onarim; #35 ve #36 bu grubu ölçer).
  select public.save_expense(
    '40101010-1010-1010-1010-101010101011', null,
    '{"description":"Yeni gider kirk","amount":456.78,"category":"bakim-onarim","kalem":"bina-onarim","expenseDate":"2026-01-15","documentType":"makbuz","documentNo":"D40-034"}'::jsonb
  ) into v_id;
  if v_id is null then
    raise exception 'save_expense uuid dönmedi';
  end if;
  perform set_config('pgtap.new_expense_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.new_expense_id', true) is not null,
  'RPC save_expense: owner başarıyla YENİ gider kaydeder, uuid döner');                                                            -- 34

-- (35) yeni satır DOĞRU alanlarla eklendi.
select results_eq(
  format($$select description, amount, category, expense_date from expenses where id = %L$$,
    current_setting('pgtap.new_expense_id')::uuid),
  $$values ('Yeni gider kirk'::text, 456.78::numeric(12,2), 'bakim-onarim'::text, '2026-01-15'::date)$$,
  'save_expense: yeni satır DOĞRU alanlarla eklendi');                                                                             -- 35

-- (36) audit_log 'expense.saved' diff amount+category TAŞIR (İSTİSNA —
-- TASARIM KARARI 4, description YİNE YOK).
-- G99: diff artık kalem de taşır — tam eşitliğe 'kalem', 'bina-onarim' çifti eklendi.
select ok(
  (select diff = jsonb_build_object('expense_id', current_setting('pgtap.new_expense_id')::uuid,
                                     'amount', 456.78::numeric(12,2), 'category', 'bakim-onarim',
                                     'kalem', 'bina-onarim')
   from audit_log where organization_id='40101010-1010-1010-1010-101010101011'
     and action='expense.saved' and entity_id=current_setting('pgtap.new_expense_id')::uuid),
  'save_expense: audit_log expense.saved diff amount+category+kalem TAŞIR (İSTİSNA — description YOK)');                                 -- 36

-- (37) Başarı: owner MEVCUT gideri (expTargetA) günceller.
-- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (update dalına ulaşmak) değişmedi.
-- G99: kalem eklendi (maas-ucret → grup personel-maas; #38 ve #47 bu grubu ölçer).
select lives_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', '40701000-0000-0000-0000-000000000001',
    '{"description":"Guncellendi","amount":222.22,"category":"personel-maas","kalem":"maas-ucret","expenseDate":"2026-01-20","documentType":"fatura","documentNo":"D40-037"}'::jsonb)$$,
  'RPC save_expense: owner MEVCUT gideri başarıyla günceller (hata fırlatmadı)');                                                  -- 37

-- (38) satır güncellendi.
select results_eq(
  $$select description, amount, category from expenses where id = '40701000-0000-0000-0000-000000000001'$$,
  $$values ('Guncellendi'::text, 222.22::numeric(12,2), 'personel-maas'::text)$$,
  'save_expense: MEVCUT satır DOĞRU güncellendi');                                                                                 -- 38

-- (39) org-korelasyon: owner B40, org-A40'ın giderini (expTargetA) KENDİ
-- org'uyla güncellemeye çalışır → gecersiz_girdi.
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd40-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (org-korelasyon) değişmedi.
-- G99: kalem eklendi (diger-gider; org B40'ın KENDİ katalog satırı) — org-korelasyon kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101012', '40701000-0000-0000-0000-000000000001',
    '{"description":"Ele gecirme","amount":1,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01","documentType":"fatura","documentNo":"D40-039"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: owner B40, org-A40''ın giderini KENDİ org''uyla güncelleyemez (çapraz-kiracı izolasyon)');                    -- 39
reset role;

-- (40) davranış kilidi: owner A40, BAŞTAN SİLİK exp_s5'i (deleted_at dolu,
-- kurulumdaki fikstür) p_expense hedefiyle günceller → gecersiz_girdi. Update
-- dalının FOR UPDATE sorgusu `deleted_at is null` filtresini SORGUNUN İÇİNE
-- koyar (gider_sema.sql save_expense) — silik satır hiç BULUNMAZ, "id/org
-- yanlış" ile "id/org doğru ama silik" ayrımı YOK, ikisi de aynı
-- gecersiz_girdi'ye düşer. Bu, delete_expense'in ÇİFT-SİLME'de (adım 45)
-- gecersiz_durum fırlatmasından BİLİNÇLİ FARKI — delete_expense'in FOR UPDATE
-- sorgusu deleted_at filtresi UYGULAMAZ (satırı BULUR, "zaten silik" ayrımını
-- kendi içinde ayrı bir kontrolle yapar). İki RPC'nin silik-satır davranışı
-- KASITLI olarak asimetrik — bu test regresyon değil, mevcut tasarımın
-- kilididir (v1.1 sertleştirme paketi Görev 7).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (silik satır/FOR UPDATE davranış kilidi) değişmedi.
-- G99: kalem eklendi (diger-gider) — silik satır/FOR UPDATE kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_expense('40101010-1010-1010-1010-101010101011', '40601000-0000-0000-0000-000000000005',
    '{"description":"Silik hedef","amount":100,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01","documentType":"fatura","documentNo":"D40-040"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'RPC save_expense: BAŞTAN SİLİK exp_s5 hedefiyle güncelleme gecersiz_girdi ile reddedilir (delete_expense''in gecersiz_durum ayrımından BİLİNÇLİ FARKI — davranış kilidi)'); -- 40
reset role;

-- ── delete_expense ──────────────────────────────────────────────────

-- (41) Y5-4b: öğretmen rol kapısı iddiası rol dışı üyelikle birlikte çıktı.

-- (41) org-korelasyon: owner B40, org-A40'ın giderini KENDİ org'uyla silmeye
-- çalışır → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_expense('40101010-1010-1010-1010-101010101012','40701000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_girdi',
  'RPC delete_expense: owner B40, org-A40''ın giderini KENDİ org''uyla silemez (çapraz-kiracı izolasyon)');                        -- 42
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (42) Başarı: owner expTargetA'yı siler (soft-delete).
select lives_ok(
  $$select public.delete_expense('40101010-1010-1010-1010-101010101011','40701000-0000-0000-0000-000000000001')$$,
  'RPC delete_expense: owner başarıyla siler (hata fırlatmadı)');                                                                  -- 43

-- (43) soft-silik satır owner'ın SELECT'inde GÖRÜNMEZ (RLS deleted_at is
-- null filtresi — TASARIM KARARI 3).
select results_eq(
  $$select count(*)::int from expenses where id = '40701000-0000-0000-0000-000000000001'$$,
  array[0], 'delete_expense: soft-silik satır RLS SELECT''te GÖRÜNMEZ');                                                           -- 44
reset role;

-- (44) satır GERÇEKTEN silinmedi — deleted_at DOLDU (superuser bağlamında
-- doğrudan tablo okuması, RLS bypass).
select results_eq(
  $$select (deleted_at is not null) from expenses where id = '40701000-0000-0000-0000-000000000001'$$,
  $$values (true)$$,
  'delete_expense: satır HARD-DELETE edilmedi, yalnız deleted_at dolduruldu (soft-delete — TASARIM KARARI 3)');                    -- 45

-- (45) çift-silme: zaten silik satır tekrar silinmeye çalışılır → gecersiz_durum.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_expense('40101010-1010-1010-1010-101010101011','40701000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_durum',
  'RPC delete_expense: ÇİFT-SİLME (zaten silik) gecersiz_durum ile reddedilir');                                                   -- 46

-- (46) audit_log 'expense.deleted' diff amount+category (SİLİNMEDEN ÖNCEKİ
-- değerler — 222.22/personel-maas, adım 38'de güncellenmiş haliyle).
select ok(
  (select diff = jsonb_build_object('expense_id', '40701000-0000-0000-0000-000000000001'::uuid,
                                     'amount', 222.22::numeric(12,2), 'category', 'personel-maas')
   from audit_log where organization_id='40101010-1010-1010-1010-101010101011'
     and action='expense.deleted' and entity_id='40701000-0000-0000-0000-000000000001'),
  'delete_expense: audit_log expense.deleted diff amount+category TAŞIR (silinmeden önceki değerler)');                            -- 47
reset role;

-- ── get_finance_summary ─────────────────────────────────────────────
-- Beklenen (fikstür yorumuna bkz.): toplam_gelir=1200.00 (pay1+pay2, pay3
-- ARALIK DIŞI); toplam_gider=1300.00 (exp_s1+s2+s3, s4 ARALIK DIŞI, s5 SİLİK);
-- net=-100.00; tahsilat_orani=1500.00/1800.00*100=83.33 (v1.1 G2 ORAN KURALI —
-- 0-100 yüzde puanı; inv1+inv2 pay / inv1+inv2+inv3 due, inv4 cancelled HARİÇ,
-- inv5 ARALIK DIŞI HARİÇ); aylik=2 satır (2025-01, 2025-02); kategori_dagilimi=2
-- satır (mutfak-gida 1000.00, fatura-kira 300.00 — kirtasiye-egitim SİLİK
-- olduğundan YOK, diger ARALIK DIŞI olduğundan YOK).

-- (48), (49) Y5-4b: öğretmen ve veli rol kapısı iddiaları rol dışı üyelikle birlikte çıktı.

-- (49) org-B izolasyonu: owner B40, org-A40'ın özetini KENDİ kimliğiyle
-- sorgular → yetkisiz (current_role(org-A40) owner-B için NULL/'' döner).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')$$,
  'P0001', 'yetkisiz',
  'RPC get_finance_summary: owner B40, org-A40''ın özetini KENDİ hesabıyla sorgulayamaz (çapraz-kiracı izolasyon)');               -- 50
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (50) girdi kapısı: p_start > p_end → gecersiz_girdi.
select throws_ok(
  $$select public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-03-01','2025-01-01')$$,
  'P0001', 'gecersiz_girdi',
  'RPC get_finance_summary: p_start > p_end gecersiz_girdi ile reddedilir');                                                       -- 51

-- (51) toplam_gelir doğru (1200.00 — pay1+pay2, pay3 ARALIK DIŞI hariç).
select ok(
  (select (public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->>'toplam_gelir')::numeric = 1200.00),
  'get_finance_summary: toplam_gelir=1200.00 (aralık dışı pay3 HARİÇ)');                                                           -- 52

-- (52) toplam_gider doğru (1300.00 — exp_s1+s2+s3, s4 aralık dışı + s5 silik HARİÇ).
select ok(
  (select (public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->>'toplam_gider')::numeric = 1300.00),
  'get_finance_summary: toplam_gider=1300.00 (aralık dışı + silik HARİÇ)');                                                        -- 53

-- (53) net = toplam_gelir - toplam_gider = -100.00.
select ok(
  (select (public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->>'net')::numeric = -100.00),
  'get_finance_summary: net=-100.00 (1200.00-1300.00)');                                                                           -- 54

-- (54) tahsilat_orani = 1500.00/1800.00*100 = 83.33 (v1.1 G2 ORAN KURALI —
-- 0-100 yüzde puanı, inv4 cancelled HARİÇ paydan/paydadan, inv5 aralık dışı
-- HARİÇ).
select ok(
  (select (public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->>'tahsilat_orani')::numeric = 83.33),
  'get_finance_summary: tahsilat_orani=83.33 (0-100 yüzde puanı — v1.1 G2 ORAN KURALI, cancelled/aralık-dışı invoices HARİÇ)');    -- 55

-- (55) tahsilat_orani payda-0 dalı: owner-b40 KENDİ org'unda (org B'nin bu
-- aralıkta HİÇ faturası yok — v_due_toplam=0) sorgular → 0 döner (v1.1 G2 ORAN
-- KURALI'nın payda-0 dalı hâlâ 0-100 ölçeğinde doğru, TASARIM KARARI 8).
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd40-0000-0000-0000-000000000001","role":"authenticated"}', true);
select ok(
  (select (public.get_finance_summary('40101010-1010-1010-1010-101010101012','2025-01-01','2025-02-28')->>'tahsilat_orani')::numeric = 0),
  'get_finance_summary: tahsilat_orani=0 (org B''nin aralıkta faturası yok — payda-0 dalı, v1.1 G2)');                             -- 56
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa40-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (56) aylik: 2 satır (2025-01, 2025-02) — veri olmayan ay YOK bu aralıkta.
select ok(
  (select jsonb_array_length(public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->'aylik') = 2),
  'get_finance_summary: aylik iki satır (2025-01 + 2025-02)');                                                                     -- 57

-- (57) aylik içerik: Ocak gelir=1200.00/gider=800.00, Şubat gelir=0.00/gider=500.00.
select ok(
  (select public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->'aylik'
    = jsonb_build_array(
        jsonb_build_object('ay','2025-01','gelir',1200.00,'gider',800.00),
        jsonb_build_object('ay','2025-02','gelir',0.00,'gider',500.00)
      )),
  'get_finance_summary: aylik içerik DOĞRU (Ocak 1200/800, Şubat 0/500)');                                                         -- 58

-- (58) kategori_dagilimi: 2 satır (kirtasiye-egitim SİLİK, diger ARALIK DIŞI).
select ok(
  (select jsonb_array_length(public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->'kategori_dagilimi') = 2),
  'get_finance_summary: kategori_dagilimi iki satır (silik + aralık-dışı kategoriler HARİÇ)');                                     -- 59

-- (59) kategori_dagilimi içerik: mutfak-gida=1000.00 (800+200 BİRLEŞTİ), fatura-kira=300.00.
select ok(
  (select public.get_finance_summary('40101010-1010-1010-1010-101010101011','2025-01-01','2025-02-28')->'kategori_dagilimi'
    = jsonb_build_array(
        jsonb_build_object('category','mutfak-gida','toplam',1000.00),
        jsonb_build_object('category','fatura-kira','toplam',300.00)
      )),
  'get_finance_summary: kategori_dagilimi içerik DOĞRU (mutfak-gida 800+200=1000 BİRLEŞTİ, fatura-kira 300)');                     -- 60
reset role;

select * from finish();
rollback;
