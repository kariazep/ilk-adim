begin;
create extension if not exists pgtap with schema extensions;
select plan(79); -- Y5-4b: 83→79 — 63–64 (teacher) ve 65–66 (accounting) iddiaları ile iki rol dışı üyelik kalktı · Y5-3: 83→83 — accounting olumluları (#65, #66) olumsuza çevrildi

-- G99 Koşu A — expenses/incomes yeni kolonları (kalem, payment_method,
-- counterparty, file_path/file_mime/file_name), 7+7 kısıt, category CHECK
-- genişlemesi, finance-documents kovası (POLİTİKASIZ), expenses kolon düzeyi
-- service_role izni ve save_expense/save_income kalem kapısı. Kaynak migration:
-- 20261001110000_g99_gelir_gider_kolonlar.sql (katalog tablosu:
-- 20261001100000_g99_finans_kalem_katalogu.sql). İskelet: 40_expenses.sql
-- (iki-org + ÜÇ KAPI + throws_ok/lives_ok kalıbı) + 83_g30_dekont.sql (kova ve
-- pg_policies kör-tarama idiyomu).
--
-- UUID öneki (dosya no 37): org A37 37101010-…-101011 (owner; accounting ve
-- teacher üyelikleri Y5-4b'de kalktı), org B37 …-101012 (owner).
-- Kullanıcılar aaaaaa37 (owner A) / dddddd37 (owner B). Kampüs: her okulun otomatik tek "Merkez" kampüsü
-- set_location_id_default ile location_id'yi doldurur (RPC ve doğrudan insert)
-- — ek kampüs KURULMAZ. 84 sistem kalemi org insert trigger'ıyla gelir — elle
-- EKLENMEZ (PK çakışır); yalnız okul-özel kalemler fikstürle eklenir.
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in AYNI dosyada pozitif
-- ikizi var; her sayaç en az bir fikstür satırıyla > 0 kanıtlanır (kör-tarama
-- eşi: report-photos policy sayısı). SIRA: kalem pasifleştirmesi
-- (finance_items.aktif = false) aktif kalem isteyen TÜM iddialardan SONRA
-- yapılır (bölüm 6); pasif zincirler ondan sonra gelir (bölüm 7). Bölüm 8 (en sonda):
-- katalog grup kümeleri ↔ category CHECK listeleri sözleşmesi (iki ayrı migration'ın
-- listeleri birbirinden kopmasın diye).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass)
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa37-0000-0000-0000-000000000001','authenticated','authenticated','owner-a37@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd37-0000-0000-0000-000000000001','authenticated','authenticated','owner-b37@test.local', now());

insert into organizations (id, name, slug) values
  ('37101010-1010-1010-1010-101010101011','Okul A37','okul-a37-test'),
  ('37101010-1010-1010-1010-101010101012','Okul B37','okul-b37-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('37101010-1010-1010-1010-101010101011','aaaaaa37-0000-0000-0000-000000000001','owner','active'),
  ('37101010-1010-1010-1010-101010101012','dddddd37-0000-0000-0000-000000000001','owner','active');

-- Okul-özel kalemler. Org B'ye bir gider + bir gelir özel kalemi (org A'nın
-- ASLA kullanamayacağı çapraz-kiracı hedefleri); org A'ya FARKLI slug'lı bir
-- gider + bir gelir özel kalemi (pozitif ikizler). Org A'da org B'nin slug'ları
-- ('ozel-1', 'ozel-2') YOKTUR.
insert into finance_items (organization_id, slug, tur, grup, etiket) values
  ('37101010-1010-1010-1010-101010101012','ozel-1','gider','diger','Okul B ozel gider'),
  ('37101010-1010-1010-1010-101010101012','ozel-2','gelir','diger','Okul B ozel gelir'),
  ('37101010-1010-1010-1010-101010101011','okul-ozel-gider','gider','diger','Okul A ozel gider'),
  ('37101010-1010-1010-1010-101010101011','okul-ozel-gelir','gelir','diger','Okul A ozel gelir');

-- Dosyalı fikstür satırları (update dalının file_* kolonlarını KORUDUĞUNU
-- kanıtlamak için): id açık, dosya yolu '<org>/<expense|income>/<satır id>/…'.
insert into expenses (id, organization_id, description, amount, category, expense_date,
                      document_type, document_no, kalem, file_path, file_mime, file_name) values
  ('37601000-0000-0000-0000-000000000001','37101010-1010-1010-1010-101010101011','G37 dosyali gider',100.00,'kirtasiye-egitim','2026-01-10',
   'fatura','G37-DOSYA-1','kirtasiye',
   '37101010-1010-1010-1010-101010101011/expense/37601000-0000-0000-0000-000000000001/37f00000-0000-0000-0000-000000000001.pdf',
   'application/pdf','fatura.pdf');
insert into incomes (id, organization_id, description, amount, category, income_date,
                     document_type, document_no, kalem, file_path, file_mime, file_name) values
  ('37701000-0000-0000-0000-000000000001','37101010-1010-1010-1010-101010101011','G37 dosyali gelir',100.00,'bagis','2026-01-10',
   'makbuz','G37-GDOSYA-1','nakdi-bagis',
   '37101010-1010-1010-1010-101010101011/income/37701000-0000-0000-0000-000000000001/37f00000-0000-0000-0000-000000000002.png',
   'image/png','makbuz.png');

-- ════════════════════════════════════════════════════════════════════
-- 1. Kova — finance-documents: PRIVATE, 10 MB, dört tür; storage.objects
--    üzerinde POLİTİKA YOK (dekont TASARIM KARARI 2 — bilinçli, eksik değil).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select b.public from storage.buckets b where b.id = 'finance-documents'),
  false, 'finance-documents kovası PRIVATE (public = false)');                                                                     -- 1
select is(
  (select b.file_size_limit from storage.buckets b where b.id = 'finance-documents'),
  10485760::bigint, 'finance-documents kovası 10 MB (10485760 bayt) sınırıyla var');                                               -- 2
select is(
  (select b.allowed_mime_types from storage.buckets b where b.id = 'finance-documents'),
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  'finance-documents kovası dört türe (pdf/jpeg/png/webp) izin verir');                                                            -- 3
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') like '%finance-documents%' or coalesce(with_check, '') like '%finance-documents%')),
  0, 'storage.objects: finance-documents kovası için policy YOK (kimse erişemez; yalnız EF service-role)');                         -- 4
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') like '%payment-receipts%' or coalesce(with_check, '') like '%payment-receipts%')),
  0, 'storage.objects: payment-receipts (dekont kovası, aynı duruş) için de policy YOK');                                          -- 5
select ok(
  (select count(*) from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') like '%report-photos%' or coalesce(with_check, '') like '%report-photos%')) > 0,
  'kör-tarama eşi: AYNI tarama policy''li report-photos kovasını BULUR (> 0) — yukarıdaki 0''lar boş tarama değil');                -- 6

-- ════════════════════════════════════════════════════════════════════
-- 2. Kolon düzeyi service_role izni — expenses'te YALNIZ üç dosya kolonu
--    (tablo düzeyi UPDATE geri alındı); incomes zaten `grant all` taşır.
-- ════════════════════════════════════════════════════════════════════
select is(has_column_privilege('service_role', 'public.expenses', 'file_path', 'UPDATE'), true,
  'service_role: expenses.file_path UPDATE edebilir (kolon düzeyi grant)');                                                        -- 7
select ok(
  has_column_privilege('service_role', 'public.expenses', 'file_mime', 'UPDATE')
  and has_column_privilege('service_role', 'public.expenses', 'file_name', 'UPDATE'),
  'service_role: expenses.file_mime ve file_name da UPDATE edebilir (üç kolonlu grant tam)');                                       -- 8
select is(has_column_privilege('service_role', 'public.expenses', 'amount', 'UPDATE'), false,
  'service_role: expenses.amount UPDATE EDEMEZ (tablo düzeyi UPDATE geri alındı)');                                                 -- 9
select is(has_column_privilege('service_role', 'public.incomes', 'file_path', 'UPDATE'), true,
  'service_role: incomes.file_path UPDATE edebilir (incomes grant all, değişmedi)');                                               -- 10

-- ════════════════════════════════════════════════════════════════════
-- 3. Kısıtlar adlarıyla var (iki tabloda yedişer; davranışları bölüm 4'te).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from pg_constraint
    where conrelid = 'public.expenses'::regclass
      and conname in ('expenses_kalem_fkey', 'expenses_payment_method_check', 'expenses_counterparty_check',
                      'expenses_file_check', 'expenses_file_mime_check', 'expenses_file_name_check',
                      'expenses_file_path_check')),
  7, 'expenses: yedi G99 kısıtının tamamı adlarıyla var');                                                                         -- 11
select is(
  (select count(*)::int from pg_constraint
    where conrelid = 'public.incomes'::regclass
      and conname in ('incomes_kalem_fkey', 'incomes_payment_method_check', 'incomes_counterparty_check',
                      'incomes_file_check', 'incomes_file_mime_check', 'incomes_file_name_check',
                      'incomes_file_path_check')),
  7, 'incomes: yedi G99 kısıtının tamamı adlarıyla var');                                                                          -- 12

-- ════════════════════════════════════════════════════════════════════
-- 3b. ACL — create or replace SONRASI üçlü revoke + dar grant TEKRAR
-- basıldı mı (G27 dersi): anon (ve PUBLIC) EXECUTE YOK × authenticated ve
-- service_role VAR.
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('anon', 'public.save_expense(uuid, uuid, jsonb)', 'EXECUTE'), false,
  'ACL: anon save_expense''i ÇALIŞTIRAMAZ (create-or-replace sonrası grant sızıntısı yok)');                                        -- 13
select ok(
  has_function_privilege('authenticated', 'public.save_expense(uuid, uuid, jsonb)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.save_expense(uuid, uuid, jsonb)', 'EXECUTE'),
  'ACL: authenticated ve service_role save_expense''i ÇALIŞTIRABİLİR (K4 pozitif ikizi)');                                          -- 14
select is(has_function_privilege('anon', 'public.save_income(uuid, uuid, jsonb)', 'EXECUTE'), false,
  'ACL: anon save_income''ı ÇALIŞTIRAMAZ (create-or-replace sonrası grant sızıntısı yok)');                                         -- 15
select ok(
  has_function_privilege('authenticated', 'public.save_income(uuid, uuid, jsonb)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.save_income(uuid, uuid, jsonb)', 'EXECUTE'),
  'ACL: authenticated ve service_role save_income''ı ÇALIŞTIRABİLİR (K4 pozitif ikizi)');                                           -- 16

-- ════════════════════════════════════════════════════════════════════
-- 4. CHECK ve FK davranışı — postgres bağlamında DOĞRUDAN insert (RLS bypass;
--    RPC kapısının ARKASINDAKİ yedek savunma hattı). Her negatifin pozitif
--    ikizi aynı bölümde.
-- ════════════════════════════════════════════════════════════════════

-- ── expenses ────────────────────────────────────────────────────────
select throws_ok(
  $$insert into expenses (id, organization_id, description, amount, category, expense_date, file_path, file_mime, file_name)
    values ('37602000-0000-0000-0000-000000000001', '37101010-1010-1010-1010-101010101011', 'G37 chk yabanci yol', 10.00, 'diger', '2026-01-11',
            '37101010-1010-1010-1010-101010101012/expense/37602000-0000-0000-0000-000000000001/x.pdf', 'application/pdf', 'x.pdf')$$,
  '23514', null, 'CHECK: başka okul önekli file_path expenses_file_path_check ile reddedilir');                                    -- 17
select lives_ok(
  $$insert into expenses (id, organization_id, description, amount, category, expense_date, file_path, file_mime, file_name)
    values ('37602000-0000-0000-0000-000000000002', '37101010-1010-1010-1010-101010101011', 'G37 chk dosyali', 10.00, 'diger', '2026-01-11',
            '37101010-1010-1010-1010-101010101011/expense/37602000-0000-0000-0000-000000000002/x.pdf', 'application/pdf', 'x.pdf')$$,
  'CHECK ikizi: kendi okul önekli yol + üç dosya kolonu dolu satır kabul edilir');                                                   -- 18
select throws_ok(
  $$insert into expenses (id, organization_id, description, amount, category, expense_date, file_path, file_mime)
    values ('37602000-0000-0000-0000-000000000003', '37101010-1010-1010-1010-101010101011', 'G37 chk adsiz dosya', 10.00, 'diger', '2026-01-11',
            '37101010-1010-1010-1010-101010101011/expense/37602000-0000-0000-0000-000000000003/x.pdf', 'application/pdf')$$,
  '23514', null, 'CHECK: file_name olmadan file_path expenses_file_check ile reddedilir (üçü birlikte dolu ya da boş)');             -- 19
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date, payment_method)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk odeme x', 10.00, 'diger', '2026-01-11', 'x')$$,
  '23514', null, 'CHECK: payment_method ''x'' expenses_payment_method_check ile reddedilir');                                       -- 20
select lives_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date, payment_method)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk odeme cash', 10.00, 'diger', '2026-01-11', 'cash')$$,
  'CHECK ikizi: payment_method ''cash'' kabul edilir');                                                                            -- 21
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk kategori yok', 10.00, 'yok-boyle', '2026-01-11')$$,
  '23514', null, 'CHECK: category ''yok-boyle'' expenses_category_check ile reddedilir');                                           -- 22
select lives_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk kategori yeni', 10.00, 'ulasim-servis', '2026-01-11')$$,
  'CHECK ikizi: YENİ gider grubu ulasim-servis kabul edilir (14''lü liste)');                                                       -- 23
select lives_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk kategori eski', 10.00, 'mutfak-gida', '2026-01-11')$$,
  'CHECK ikizi: ESKİ gider grubu mutfak-gida kabul edilmeye devam eder (liste genişledi, daralmadı)');                               -- 24
select throws_ok(
  format($$insert into expenses (organization_id, description, amount, category, expense_date, counterparty)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk uzun karsi taraf', 10.00, 'diger', '2026-01-11', %L)$$, repeat('a', 121)),
  '23514', null, 'CHECK: 121 karakterlik counterparty expenses_counterparty_check ile reddedilir');                                  -- 25
select throws_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date, kalem)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk yabanci kalem', 10.00, 'diger', '2026-01-11', 'ozel-1')$$,
  '23503', null, 'FK: başka okulun özel kalemi (ozel-1) expenses_kalem_fkey ile reddedilir (bileşik FK okul sınırı)');               -- 26
select lives_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date, kalem)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk kendi kalem', 10.00, 'fatura-kira', '2026-01-11', 'elektrik')$$,
  'FK ikizi: kendi okulunun sistem kalemi (elektrik) kabul edilir');                                                                -- 27

-- ── incomes ─────────────────────────────────────────────────────────
-- Gelir doğrudan insert'leri document_type/document_no (NOT NULL) taşır;
-- location_id'yi set_location_default trigger'ı doldurur.
select throws_ok(
  $$insert into incomes (id, organization_id, description, amount, category, income_date, document_type, document_no,
                         file_path, file_mime, file_name)
    values ('37702000-0000-0000-0000-000000000001', '37101010-1010-1010-1010-101010101011', 'G37 chk gelir yanlis kapsam', 10.00, 'diger', '2026-01-11',
            'makbuz', 'G37-C28',
            '37101010-1010-1010-1010-101010101011/expense/37702000-0000-0000-0000-000000000001/x.pdf', 'application/pdf', 'x.pdf')$$,
  '23514', null, 'CHECK: incomes için expense kapsamlı file_path incomes_file_path_check ile reddedilir (kapsam sabiti income)');   -- 28
select lives_ok(
  $$insert into incomes (id, organization_id, description, amount, category, income_date, document_type, document_no,
                         file_path, file_mime, file_name, payment_method, counterparty)
    values ('37702000-0000-0000-0000-000000000002', '37101010-1010-1010-1010-101010101011', 'G37 chk gelir dosyali', 10.00, 'diger', '2026-01-11',
            'makbuz', 'G37-C29',
            '37101010-1010-1010-1010-101010101011/income/37702000-0000-0000-0000-000000000002/x.pdf', 'application/pdf', 'x.pdf',
            'card', 'Veli Bagisi')$$,
  'CHECK ikizi: income kapsamlı yol + üç dosya kolonu + payment_method card + counterparty kabul edilir');                           -- 29
select throws_ok(
  $$insert into incomes (organization_id, description, amount, category, income_date, document_type, document_no)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk gelir kategori yok', 10.00, 'yok-boyle', '2026-01-11', 'makbuz', 'G37-C30')$$,
  '23514', null, 'CHECK: incomes category ''yok-boyle'' incomes_category_check ile reddedilir');                                     -- 30
select lives_ok(
  $$insert into incomes (organization_id, description, amount, category, income_date, document_type, document_no)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk gelir kategori yeni', 10.00, 'meb-destek', '2026-01-11', 'dekont', 'G37-C31')$$,
  'CHECK ikizi: YENİ gelir grubu meb-destek kabul edilir (9''lu liste)');                                                           -- 31
select throws_ok(
  $$insert into incomes (organization_id, description, amount, category, income_date, document_type, document_no, kalem)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk gelir yabanci kalem', 10.00, 'diger', '2026-01-11', 'makbuz', 'G37-C32', 'ozel-2')$$,
  '23503', null, 'FK: başka okulun özel gelir kalemi (ozel-2) incomes_kalem_fkey ile reddedilir (bileşik FK okul sınırı)');          -- 32
select lives_ok(
  $$insert into incomes (organization_id, description, amount, category, income_date, document_type, document_no, kalem)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk gelir kendi kalem', 10.00, 'diger', '2026-01-11', 'makbuz', 'G37-C33', 'okul-ozel-gelir')$$,
  'FK ikizi: kendi okulunun özel gelir kalemi (okul-ozel-gelir) kabul edilir');                                                     -- 33
select throws_ok(
  $$insert into incomes (organization_id, description, amount, category, income_date, document_type, document_no, payment_method)
    values ('37101010-1010-1010-1010-101010101011', 'G37 chk gelir odeme x', 10.00, 'diger', '2026-01-11', 'makbuz', 'G37-C34', 'x')$$,
  '23514', null, 'CHECK: incomes payment_method ''x'' incomes_payment_method_check ile reddedilir');                                 -- 34

-- ════════════════════════════════════════════════════════════════════
-- 5. save_expense — kalem kuralları (owner A37; TÜM kalemler AKTİF — pasif
--    zincirler bölüm 7'de). Negatiflerin diğer her alanı geçerli: yalnız kalem
--    kapısı hedeflenir (yanlış sebeple yeşil kalmaz).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 kalemsiz","amount":100,"category":"diger","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E35"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_expense: kalem yok (geçerli category tek başına YETMEZ) gecersiz_girdi ile reddedilir');                                    -- 35
select throws_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 gelir kalemi gidere","amount":100,"kalem":"nakdi-bagis","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E36"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_expense: gelir kalemi (nakdi-bagis) gider olarak gecersiz_girdi ile reddedilir (tur kapısı)');                              -- 36
select throws_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 yabanci kalem","amount":100,"kalem":"ozel-1","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E37"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_expense: org B''nin özel kalemi (ozel-1) org A''da gecersiz_girdi ile reddedilir (çapraz-kiracı)');                         -- 37
select lives_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 okul ozel gider","amount":100,"kalem":"okul-ozel-gider","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E38"}'::jsonb)$$,
  'save_expense: K4 ikizi — org A''nın KENDİ özel gider kalemi (okul-ozel-gider) kabul edilir');                                    -- 38

-- category türetme: gönderilen 'diger' YOKSAYILIR, grup kalemden gelir.
select lives_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 elektrik","amount":321.50,"category":"diger","kalem":"elektrik","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E39"}'::jsonb)$$,
  'save_expense: K4 ikizi — geçerli gider kalemi (elektrik) ile kayıt başarılı');                                                   -- 39
select results_eq(
  $$select category, kalem from expenses
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 elektrik'$$,
  $$values ('fatura-kira'::text, 'elektrik'::text)$$,
  'save_expense: category gönderilen diger DEĞİL, kalemin grubu (elektrik → fatura-kira)');                                         -- 40
select results_eq(
  $$select a.diff->>'kalem', a.diff->>'category' from audit_log a
     where a.organization_id = '37101010-1010-1010-1010-101010101011' and a.action = 'expense.saved'
       and a.entity_id = (select e.id from expenses e
                           where e.organization_id = '37101010-1010-1010-1010-101010101011' and e.description = 'G37 elektrik')$$,
  $$values ('elektrik'::text, 'fatura-kira'::text)$$,
  'save_expense: audit_log expense.saved diff kalem ve grup (category) TAŞIR');                                                     -- 41

-- ödeme yöntemi + karşı taraf
select throws_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 gecersiz odeme","amount":50,"kalem":"diger-gider","paymentMethod":"cheque","expenseDate":"2026-01-16","documentType":"fatura","documentNo":"G37-E42"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_expense: paymentMethod ''cheque'' (cash/transfer/card dışı) gecersiz_girdi ile reddedilir');                                -- 42
select lives_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 odeme yontemi","amount":75.25,"kalem":"diger-gider","paymentMethod":"transfer","counterparty":"CK Enerji","expenseDate":"2026-01-16","documentType":"fatura","documentNo":"G37-E43"}'::jsonb)$$,
  'save_expense: K4 ikizi — paymentMethod ''transfer'' + counterparty ile kayıt başarılı');                                          -- 43
select results_eq(
  $$select payment_method, counterparty from expenses
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 odeme yontemi'$$,
  $$values ('transfer'::text, 'CK Enerji'::text)$$,
  'save_expense: ödeme yöntemi ve karşı taraf satıra YAZILDI (transfer / CK Enerji)');                                              -- 44
select ok(
  (select a.diff->'counterparty' is null and a.diff::text not like '%CK Enerji%'
     from audit_log a
    where a.organization_id = '37101010-1010-1010-1010-101010101011' and a.action = 'expense.saved'
      and a.entity_id = (select e.id from expenses e
                          where e.organization_id = '37101010-1010-1010-1010-101010101011' and e.description = 'G37 odeme yontemi')),
  'save_expense: audit_log diff karşı tarafı TAŞIMAZ (KVKK veri minimizasyonu)');                                                   -- 45
select throws_ok(
  format($$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', 'G37 uzun karsi taraf', 'amount', 50, 'kalem', 'diger-gider', 'counterparty', %L,
      'expenseDate', '2026-01-16', 'documentType', 'fatura', 'documentNo', 'G37-E46'))$$, repeat('a', 121)),
  'P0001', 'gecersiz_girdi',
  'save_expense: 121 karakterlik counterparty gecersiz_girdi ile reddedilir');                                                      -- 46
select lives_ok(
  format($$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', 'G37 sinir karsi taraf', 'amount', 50, 'kalem', 'diger-gider', 'counterparty', %L,
      'expenseDate', '2026-01-16', 'documentType', 'fatura', 'documentNo', 'G37-E47'))$$, repeat('a', 120)),
  'save_expense: K4 ikizi — 120 karakterlik (sınır) counterparty ile başarılı');                                                    -- 47

-- update dalı file_* kolonlarını KORUR (fikstürdeki dosyalı satır).
select lives_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', '37601000-0000-0000-0000-000000000001',
    '{"description":"G37 dosyali guncel","amount":250,"kalem":"kirtasiye","expenseDate":"2026-01-12","documentType":"fatura","documentNo":"G37-E48"}'::jsonb)$$,
  'save_expense: dosyalı satırı kalemle başarıyla günceller (update dalı)');                                                        -- 48
select results_eq(
  $$select description, amount, file_path, file_mime, file_name from expenses
     where id = '37601000-0000-0000-0000-000000000001'$$,
  $$values ('G37 dosyali guncel'::text, 250.00::numeric(12,2),
            '37101010-1010-1010-1010-101010101011/expense/37601000-0000-0000-0000-000000000001/37f00000-0000-0000-0000-000000000001.pdf'::text,
            'application/pdf'::text, 'fatura.pdf'::text)$$,
  'save_expense: update file_path/file_mime/file_name kolonlarını KORUR (satır güncellendi, dosya yerinde)');                       -- 49

-- ════════════════════════════════════════════════════════════════════
-- 5b. save_income — AYNI çekirdek kurallar (tur = 'gelir'; owner A37).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 gelir kalemsiz","amount":100,"category":"bagis","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I50"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_income: kalem yok (geçerli category tek başına YETMEZ) gecersiz_girdi ile reddedilir');                                     -- 50
select throws_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 gider kalemi gelire","amount":100,"kalem":"elektrik","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I51"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_income: gider kalemi (elektrik, AKTİF) gelir olarak gecersiz_girdi ile reddedilir (tur kapısı)');                           -- 51
select throws_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 yabanci gelir kalemi","amount":100,"kalem":"ozel-2","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I52"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_income: org B''nin özel gelir kalemi (ozel-2) org A''da gecersiz_girdi ile reddedilir (çapraz-kiracı)');                    -- 52
select lives_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 okul ozel gelir","amount":100,"kalem":"okul-ozel-gelir","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I53"}'::jsonb)$$,
  'save_income: K4 ikizi — org A''nın KENDİ özel gelir kalemi (okul-ozel-gelir) kabul edilir');                                    -- 53
select lives_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 kermes","amount":410.75,"category":"diger","kalem":"kermes-geliri","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I54"}'::jsonb)$$,
  'save_income: K4 ikizi — geçerli gelir kalemi (kermes-geliri) ile kayıt başarılı');                                               -- 54
select results_eq(
  $$select category, kalem from incomes
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 kermes'$$,
  $$values ('kermes-oab'::text, 'kermes-geliri'::text)$$,
  'save_income: category gönderilen diger DEĞİL, kalemin grubu (kermes-geliri → kermes-oab)');                                      -- 55
select results_eq(
  $$select a.diff->>'kalem', a.diff->>'category' from audit_log a
     where a.organization_id = '37101010-1010-1010-1010-101010101011' and a.action = 'income.saved'
       and a.entity_id = (select i.id from incomes i
                           where i.organization_id = '37101010-1010-1010-1010-101010101011' and i.description = 'G37 kermes')$$,
  $$values ('kermes-geliri'::text, 'kermes-oab'::text)$$,
  'save_income: audit_log income.saved diff kalem ve grup (category) TAŞIR');                                                       -- 56
select throws_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 gelir gecersiz odeme","amount":50,"kalem":"diger-gelir","paymentMethod":"cheque","incomeDate":"2026-01-16","documentType":"makbuz","documentNo":"G37-I57"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_income: paymentMethod ''cheque'' gecersiz_girdi ile reddedilir');                                                           -- 57
select lives_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 gelir odeme","amount":60.50,"kalem":"diger-gelir","paymentMethod":"card","counterparty":"Ahmet Yilmaz Bagisi","incomeDate":"2026-01-16","documentType":"makbuz","documentNo":"G37-I58"}'::jsonb)$$,
  'save_income: K4 ikizi — paymentMethod ''card'' + counterparty ile kayıt başarılı');                                               -- 58
select results_eq(
  $$select payment_method, counterparty from incomes
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 gelir odeme'$$,
  $$values ('card'::text, 'Ahmet Yilmaz Bagisi'::text)$$,
  'save_income: ödeme yöntemi ve karşı taraf satıra YAZILDI (card / Ahmet Yilmaz Bagisi)');                                         -- 59
select throws_ok(
  format($$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', 'G37 gelir uzun karsi taraf', 'amount', 50, 'kalem', 'diger-gelir', 'counterparty', %L,
      'incomeDate', '2026-01-16', 'documentType', 'makbuz', 'documentNo', 'G37-I60'))$$, repeat('a', 121)),
  'P0001', 'gecersiz_girdi',
  'save_income: 121 karakterlik counterparty gecersiz_girdi ile reddedilir');                                                       -- 60
select lives_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', '37701000-0000-0000-0000-000000000001',
    '{"description":"G37 dosyali gelir guncel","amount":175,"kalem":"nakdi-bagis","incomeDate":"2026-01-12","documentType":"makbuz","documentNo":"G37-I61"}'::jsonb)$$,
  'save_income: dosyalı geliri kalemle başarıyla günceller (update dalı)');                                                         -- 61
select results_eq(
  $$select description, amount, file_path, file_mime, file_name from incomes
     where id = '37701000-0000-0000-0000-000000000001'$$,
  $$values ('G37 dosyali gelir guncel'::text, 175.00::numeric(12,2),
            '37101010-1010-1010-1010-101010101011/income/37701000-0000-0000-0000-000000000001/37f00000-0000-0000-0000-000000000002.png'::text,
            'image/png'::text, 'makbuz.png'::text)$$,
  'save_income: update file_path/file_mime/file_name kolonlarını KORUR (satır güncellendi, dosya yerinde)');                        -- 62
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 6. Pasifleştirme fikstürü (postgres): bundan sonra aktif kalem isteyen iddia
--    YOK. Rol kapısı iddiaları 63–64 (teacher) ve 65–66 (accounting) Y5-4b'de
--    rol dışı üyeliklerle birlikte kalktı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- Pasifleştirme fikstürü: dört AKTİF kalem pasife alınır (bölüm 7'nin
-- zincirleri bunlarla çalışır). Sayaç > 0 ve tam dört: fikstür gerçekten etkili.
update finance_items set aktif = false
 where organization_id = '37101010-1010-1010-1010-101010101011'
   and slug in ('elektrik', 'su-faturasi', 'kermes-geliri', 'oab-katkisi');
select is(
  (select count(*)::int from finance_items
    where organization_id = '37101010-1010-1010-1010-101010101011' and not aktif),
  4, 'fikstür: org A''da tam dört kalem pasif (elektrik, su-faturasi, kermes-geliri, oab-katkisi)');                                -- 67

-- ════════════════════════════════════════════════════════════════════
-- 7. Pasif kalem zincirleri (owner A37): YENİ kayıt pasif kalemle REDDEDİLİR;
--    mevcut satır AYNI pasif kalemle düzenlenebilir; başka pasif kaleme
--    geçiş REDDEDİLİR ↔ aktif kaleme geçiş KABUL edilir (K4 ikizi).
--    Gider: 'G37 elektrik' satırı (bölüm 5'te elektrik ile açıldı).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa37-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 pasif yeni","amount":100,"kalem":"elektrik","expenseDate":"2026-01-18","documentType":"fatura","documentNo":"G37-E68"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_expense: PASİF kalemle (elektrik) YENİ kayıt gecersiz_girdi ile reddedilir');                                               -- 68
select lives_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011',
    (select e.id from expenses e where e.organization_id = '37101010-1010-1010-1010-101010101011' and e.description = 'G37 elektrik'),
    '{"description":"G37 elektrik","amount":400,"kalem":"elektrik","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E69"}'::jsonb)$$,
  'save_expense: pasif kalemli MEVCUT satır AYNI kalemle başarıyla düzenlenir');                                                    -- 69
select results_eq(
  $$select amount, kalem from expenses
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 elektrik'$$,
  $$values (400.00::numeric(12,2), 'elektrik'::text)$$,
  'save_expense: pasif kalemli satırın düzenlemesi GERÇEKTEN uygulandı (tutar 400, kalem elektrik)');                               -- 70
select throws_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011',
    (select e.id from expenses e where e.organization_id = '37101010-1010-1010-1010-101010101011' and e.description = 'G37 elektrik'),
    '{"description":"G37 elektrik","amount":400,"kalem":"su-faturasi","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E71"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_expense: mevcut satırı BAŞKA pasif kaleme (su-faturasi) geçirmek gecersiz_girdi ile reddedilir');                           -- 71
select lives_ok(
  $$select public.save_expense('37101010-1010-1010-1010-101010101011',
    (select e.id from expenses e where e.organization_id = '37101010-1010-1010-1010-101010101011' and e.description = 'G37 elektrik'),
    '{"description":"G37 elektrik","amount":400,"kalem":"internet-telefon","expenseDate":"2026-01-15","documentType":"fatura","documentNo":"G37-E72"}'::jsonb)$$,
  'save_expense: K4 ikizi — mevcut satırı AKTİF kaleme (internet-telefon) geçirmek başarılı');                                      -- 72
select results_eq(
  $$select kalem, category from expenses
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 elektrik'$$,
  $$values ('internet-telefon'::text, 'fatura-kira'::text)$$,
  'save_expense: kalem geçişi uygulandı (internet-telefon), grup kalemden türedi (fatura-kira)');                                   -- 73

-- Gelir: 'G37 kermes' satırı (bölüm 5b'de kermes-geliri ile açıldı).
select throws_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011', null,
    '{"description":"G37 pasif yeni gelir","amount":100,"kalem":"kermes-geliri","incomeDate":"2026-01-18","documentType":"makbuz","documentNo":"G37-I74"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_income: PASİF kalemle (kermes-geliri) YENİ kayıt gecersiz_girdi ile reddedilir');                                           -- 74
select lives_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011',
    (select i.id from incomes i where i.organization_id = '37101010-1010-1010-1010-101010101011' and i.description = 'G37 kermes'),
    '{"description":"G37 kermes","amount":500,"kalem":"kermes-geliri","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I75"}'::jsonb)$$,
  'save_income: pasif kalemli MEVCUT satır AYNI kalemle başarıyla düzenlenir');                                                     -- 75
select results_eq(
  $$select amount, kalem from incomes
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 kermes'$$,
  $$values (500.00::numeric(12,2), 'kermes-geliri'::text)$$,
  'save_income: pasif kalemli satırın düzenlemesi GERÇEKTEN uygulandı (tutar 500, kalem kermes-geliri)');                            -- 76
select throws_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011',
    (select i.id from incomes i where i.organization_id = '37101010-1010-1010-1010-101010101011' and i.description = 'G37 kermes'),
    '{"description":"G37 kermes","amount":500,"kalem":"oab-katkisi","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I77"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi',
  'save_income: mevcut satırı BAŞKA pasif kaleme (oab-katkisi) geçirmek gecersiz_girdi ile reddedilir');                            -- 77
select lives_ok(
  $$select public.save_income('37101010-1010-1010-1010-101010101011',
    (select i.id from incomes i where i.organization_id = '37101010-1010-1010-1010-101010101011' and i.description = 'G37 kermes'),
    '{"description":"G37 kermes","amount":500,"kalem":"nakdi-bagis","incomeDate":"2026-01-15","documentType":"makbuz","documentNo":"G37-I78"}'::jsonb)$$,
  'save_income: K4 ikizi — mevcut satırı AKTİF kaleme (nakdi-bagis) geçirmek başarılı');                                            -- 78
select results_eq(
  $$select kalem, category from incomes
     where organization_id = '37101010-1010-1010-1010-101010101011' and description = 'G37 kermes'$$,
  $$values ('nakdi-bagis'::text, 'bagis'::text)$$,
  'save_income: kalem geçişi uygulandı (nakdi-bagis), grup kalemden türedi (bagis)');                                               -- 79
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 8. Grup kümesi sözleşmesi (postgres bağlamı): finance_items'ın (tur, grup)
--    kümesi ilgili tablonun category CHECK'iyle BİREBİR — her sistem kalemi
--    grubu CHECK'ten geçer. Bir yazım farkı, o gruptaki HER kalemle kaydı
--    CHECK ihlaline çevirirdi. Sayaçlar > 0 ve beklenen küme boyutuna eşit.
-- ════════════════════════════════════════════════════════════════════
select lives_ok(
  $$insert into expenses (organization_id, description, amount, category, expense_date)
    select '37101010-1010-1010-1010-101010101011', 'G37 grup ' || g.grup, 1.00, g.grup, date '2026-01-19'
      from (select distinct grup from finance_items
             where organization_id = '37101010-1010-1010-1010-101010101011' and tur = 'gider') g$$,
  'sözleşme: finance_items gider grupları expenses_category_check''ten geçer');                                                    -- 80
select is(
  (select count(*)::int from expenses
    where organization_id = '37101010-1010-1010-1010-101010101011' and description like 'G37 grup %'),
  14, 'sözleşme: 14 gider grubunun tamamı satıra yazıldı (katalogun gider grup kümesi 14''lü CHECK listesine eşit)');               -- 81
select lives_ok(
  $$insert into incomes (organization_id, description, amount, category, income_date, document_type, document_no)
    select '37101010-1010-1010-1010-101010101011', 'G37 grup ' || g.grup, 1.00, g.grup, date '2026-01-19', 'makbuz', 'G37-GRP'
      from (select distinct grup from finance_items
             where organization_id = '37101010-1010-1010-1010-101010101011' and tur = 'gelir') g$$,
  'sözleşme: finance_items gelir grupları incomes_category_check''ten geçer');                                                      -- 82
select is(
  (select count(*)::int from incomes
    where organization_id = '37101010-1010-1010-1010-101010101011' and description like 'G37 grup %'),
  9, 'sözleşme: 9 gelir grubunun tamamı satıra yazıldı (katalogun gelir grup kümesi 9''lu CHECK listesine eşit)');                  -- 83

select * from finish();
rollback;
