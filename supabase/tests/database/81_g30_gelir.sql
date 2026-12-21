-- G30 Faz 5/A Adım 1 — incomes + save_income/delete_income pgTAP. Kaynak:
-- görev kartı §4.3 zorunlu kapsam listesi + K-A1..K-A6 kullanıcı kararları.
-- İskelet: 40_expenses.sql (iki-org + ÜÇ KAPI + FOR UPDATE akışı emsali),
-- 80_g30_bildirim_sayaclari.sql (lokasyon fikstür kalıbı — user_locations Y5-4'te kalktı +
-- K4 sahte-yeşil disiplini + UUID önek kalıbı). RESTRICTIVE politika deseni:
-- 66_mfa_aal_politika.sql silindi (Y3-4a); bu dosyadaki mfa_aal2_kapisi iddiası da silindi (Y3-4a).
--
-- UUID öneki (dosya no 81): org A81 81101010-…-101011 (owner, 2 kampüs),
-- org B81 …-101012 (yalnız owner, izolasyon hedefi). Kullanıcılar
-- aaaaaa81…(owner A81)/eeeeee81…(owner B81, izolasyon hedefi). Y5-4b:
-- accounting bbbbbb81…, teacher cccccc81… ve parent dddddd81… kalktı.
--
-- Fikstür tarihleri SABİT (now()'a bağlı YOK — İstanbul-fikstür dersi
-- AYNEN); tutarlar BİRBİRİNDEN FARKLI (sıralama assert'leri deterministik).
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in AYNI dosyada
-- pozitif ikizi var; her sayaç en az bir fikstür satırıyla > 0 kanıtlanır.
--
-- G99: save_income artık `kalem` ister (grup kalemden türer, `category` anahtarı
-- okunmaz); bu dosyadaki RPC çağrıları geçerli bir gelir kalemi taşır, plan(61; Y2-2'de 60'a, sonra Y3-4a: 59'a düştü) ve
-- fikstür insert'leri değişmedi (kalem kuralları 137_g99_gelir_gider_kolonlar.sql'dedir).

begin;
create extension if not exists pgtap with schema extensions;
select plan(50); -- Y5-4b: 59→50 — rol dışı üyelik süpürmesi: muhasebe / öğretmen / veli üyelikleri ile (5), (6), (9), (10), (15), (16), (18), (19), (20) silindi · Y2-2: 61→60 — "RPC save_income: KAPI 2 — past_due abonelikte abonelik_yok ile reddedilir" iddiası kalktı (abonelik kapısı söküldü) · Y3-4a: 60→59 — mfa_aal2_kapisi varlık iddiası (#61) düştü · Y5-3: 59→59 — expense.manage muhasebeyi geçirmez: accounting olumluları (9, 18, 20) olumsuza çevrildi; kampüs kapısı bu dosyada artık konum kısıtlı bir kullanıcıyla olumlu ölçülmüyor

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa81-0000-0000-0000-000000000001','authenticated','authenticated','owner-a81@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee81-0000-0000-0000-000000000001','authenticated','authenticated','owner-b81@test.local', now());

insert into organizations (id, name, slug) values
  ('81101010-1010-1010-1010-101010101011','Okul A81','okul-a81-test'),
  ('81101010-1010-1010-1010-101010101012','Okul B81','okul-b81-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('81101010-1010-1010-1010-101010101011','aaaaaa81-0000-0000-0000-000000000001','owner','active'),
  ('81101010-1010-1010-1010-101010101012','eeeeee81-0000-0000-0000-000000000001','owner','active');

-- Kampüsler: A81'de iki aktif kampüs (Kampus1/Kampus2); B81'de bir.
insert into locations (id, organization_id, name, is_active) values
  ('81201000-0000-0000-0000-000000000001','81101010-1010-1010-1010-101010101011','A81 Kampus 1', true),
  ('81201000-0000-0000-0000-000000000002','81101010-1010-1010-1010-101010101011','A81 Kampus 2', true),
  ('81201000-0000-0000-0000-000000000003','81101010-1010-1010-1010-101010101012','B81 Kampus', true);

-- Y5-4 (kampüs–hesap eşlemesi kalktı): user_locations tablosu yok;
-- current_location_ids kurucu ve yöneticiye okulun BÜTÜN kampüslerini,
-- muhasebeye boş küme döner. accounting'in organization_members satırı durur.

-- incomes fikstürü — tutarlar birbirinden farklı, tarihler sabit.
-- inc1: Kampus1, bagis, 500.00 — accounting'in GÖRMESİ gereken hedef.
-- inc2: Kampus2, etkinlik, 300.00 — accounting'in GÖRMEMESİ gereken hedef
--   (kampüs negatifi), owner'ın gördüğü ikinci satır.
-- inc3: Kampus1, BAŞTAN SİLİK (deleted_at dolu) — soft-delete'in SELECT'te
--   yok olduğunu, ama tabloda durduğunu kanıtlar.
-- incTargetA: update/delete RPC testlerinin hedefi.
-- incB1: org B81'in KENDİ geliri — izolasyon simetrisi.
insert into incomes (id, organization_id, location_id, description, amount, category,
                      income_date, document_type, document_no, deleted_at) values
  ('81601000-0000-0000-0000-000000000001','81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000001',
   'Bagis kirk bir','500.00','bagis','2026-01-05','makbuz','BAG-081-001',null),
  ('81601000-0000-0000-0000-000000000002','81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000002',
   'Etkinlik kirk bir','300.00','etkinlik','2026-01-06','fatura','ETK-081-002',null),
  ('81601000-0000-0000-0000-000000000003','81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000001',
   'Silik kermes','150.00','kermes-oab','2026-01-07','dekont','SLK-081-003',now());

insert into incomes (id, organization_id, location_id, description, amount, category,
                      income_date, document_type, document_no) values
  ('81701000-0000-0000-0000-000000000001','81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000001',
   'Guncellenecek gelir','111.11','diger','2026-02-01','makbuz','GNC-081-004'),
  ('81701000-0000-0000-0000-000000000002','81101010-1010-1010-1010-101010101012','81201000-0000-0000-0000-000000000003',
   'Org B geliri','222.22','diger','2026-02-01','makbuz','ORGB-081-005');

-- ════════════════════════════════════════════════════════════════════
-- (1)-(2) Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','incomes','incomes tablosu var');                                                                       -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='incomes'),
  true, 'incomes RLS açık');                                                                                                       -- 2

-- ════════════════════════════════════════════════════════════════════
-- (3)-(4) Aidat kapısı — CHECK ihlali (K-A1: 'aidat' kategori listesinde
-- YOK). K4 pozitif ikizi (4 geçerli kategori) aşağıda RPC başarı testinde.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into incomes (organization_id, location_id, description, amount, category,
      income_date, document_type, document_no)
    values ('81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000001',
      'Test','100.00','aidat','2026-01-01','makbuz','X-1')$$,
  '23514', null, 'check: aidat kategorisi (incomes_category_check) doğrudan insert''te reddedilir (K-A1)');                        -- 3

-- ════════════════════════════════════════════════════════════════════
-- (4)-(9) RLS SELECT — rol + izolasyon + kampüs.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa81-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from incomes where organization_id='81101010-1010-1010-1010-101010101011'$$,
  array[3], 'RLS: owner A81 ÜÇ silik-olmayan gelirini görür (inc1+inc2+incTargetA, inc3 SİLİK hariç) — TÜM kampüsler');             -- 4
reset role;

-- Y5-4b: (5) teacher ve (6) parent RLS iddiaları silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee81-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from incomes where organization_id='81101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B81 kendi org''unun gelirini görür (izolasyon simetrisi, K4 pozitif ikiz)');                                -- 7
select results_eq(
  $$select count(*)::int from incomes where organization_id='81101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B81 org-A81''ın gelirlerini GÖRMEZ (çapraz-kiracı izolasyon negatifi)');                                    -- 8
reset role;

-- Y5-4b: (9), (10) accounting kampüs iddiaları silindi.

-- ════════════════════════════════════════════════════════════════════
-- (11)-(13) Değişmezlik: yazma yolu yalnız RPC'ler.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa81-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into incomes (organization_id, location_id, description, amount, category,
      income_date, document_type, document_no)
    values ('81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000001',
      'Test','100.00','bagis','2026-01-01','makbuz','X-2')$$,
  '42501', 'permission denied for table incomes',
  'değişmezlik: owner bile incomes''e doğrudan INSERT edemez (grant seviyesinde, authenticated negatifi)');                        -- 11
select throws_ok(
  $$update incomes set amount = 500.00 where id = '81701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table incomes',
  'değişmezlik: owner bile incomes''i doğrudan UPDATE edemez (grant seviyesinde)');                                                -- 12
select throws_ok(
  $$delete from incomes where id = '81701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table incomes',
  'değişmezlik: owner bile incomes''ten doğrudan DELETE edemez (grant seviyesinde)');                                              -- 13
reset role;

-- K4 pozitif ikizi: service_role doğrudan yazabilir (aşağıda soft-delete
-- kanıtı bölümünde ayrıca kullanılır — burada yalnız YETKİ VAR'lığı,
-- kör-tarama tuzağına düşmemesi için).
select lives_ok(
  $$insert into incomes (organization_id, location_id, description, amount, category,
      income_date, document_type, document_no)
    values ('81101010-1010-1010-1010-101010101011','81201000-0000-0000-0000-000000000001',
      'service_role kanit','1.23','diger','2026-01-01','makbuz','SVC-081-006')$$,
  'değişmezlik K4 pozitif ikizi: service_role (postgres bağlamı) incomes''e doğrudan INSERT YAPABİLİR');                           -- 14

-- ════════════════════════════════════════════════════════════════════
-- RPC'ler — ÜÇ KAPI.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: (15) öğretmen ve (16) veli rol kapısı iddiaları silindi.

-- (17) KAPI 1 pozitif ikizi: owner geçerli rolle lives_ok.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa81-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Owner deneme","amount":77.77,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"OWN-081-007","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: KAPI 1 pozitif ikizi — owner geçerli rolle başarılı (hata fırlatmadı)');                                       -- 17
reset role;

-- Y5-4b: (18), (19), (20) accounting rol / kampüs kapısı iddiaları silindi.

-- ── KAPI 2 (abonelik) ───────────────────────────────────────────────
-- (21) Y2-2: "org A81 aboneliği past_due → abonelik_yok" iddiası ve onun geçici senaryosu (aboneliği past_due
-- yapıp geri alma) kalktı — abonelik kapısı söküldü; numaralar yeniden yazılmaz.
reset role;

-- (22) pozitif ikiz (K4): abonelik durumundan bağımsız hâliyle lives_ok KALIR.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa81-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G99: kalem eklendi (diger-gelir) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Ikinci kayit","amount":21.21,"category":"diger","kalem":"diger-gelir","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"SUB-081-012","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: ikinci kayit da basarili');                                                   -- 22

-- ── KAPI 3 (girdi) — 9 negatif + 9 pozitif ikiz ──────────────────────

-- (23)/(24) boş açıklama.
-- G99: kalem eklendi (nakdi-bagis) — açıklama kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"","amount":10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-2"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: boş description gecersiz_girdi ile reddedilir');                                    -- 23
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Dolu aciklama","amount":10.10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-3","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — dolu description ile başarılı');                                                                -- 24

-- (25)/(26) 201 karakter description.
-- G99: kalem eklendi (nakdi-bagis) — açıklama uzunluk kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  format($$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', %L, 'amount', 10, 'category', 'bagis', 'kalem', 'nakdi-bagis', 'incomeDate', '2026-01-01',
      'documentType', 'makbuz', 'documentNo', 'D-4'))$$, repeat('a', 201)),
  'P0001', 'gecersiz_girdi', 'RPC save_income: 201 karakterlik description gecersiz_girdi ile reddedilir');                        -- 25
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  format($$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', %L, 'amount', 10.20, 'category', 'bagis', 'kalem', 'nakdi-bagis', 'incomeDate', '2026-01-01',
      'documentType', 'makbuz', 'documentNo', 'D-5', 'locationId', '81201000-0000-0000-0000-000000000001'))$$, repeat('a', 200)),
  'RPC save_income: pozitif ikiz — 200 karakterlik (sınır) description ile başarılı');                                             -- 26

-- (27)/(28) geçersiz kategori.
-- G99: kategori kapısı kalktı; kira artık KALEM anahtarı olarak gönderilir (katalogda yok) — ad kalem kapısına uyarlandı.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10,"category":"kira","kalem":"kira","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-6"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: katalogda olmayan kalem (''kira'' — K-A1 beşinci slug YOK) gecersiz_girdi ile reddedilir (kalem kapısı)'); -- 27
-- G99: kalem eklendi (diger-gelir) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10.30,"category":"diger","kalem":"diger-gelir","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-7","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — geçerli kalem (diger-gelir) ile başarılı');                                                        -- 28

-- (29)/(30) tutar 0.
-- G99: kalem eklendi (nakdi-bagis) — amount kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":0,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-8"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: amount=0 gecersiz_girdi ile reddedilir');                                           -- 29
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":0.01,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-9","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — amount=0.01 (alt sınır) ile başarılı');                                                         -- 30

-- (31)/(32) tutar tavanın üstü.
-- G99: kalem eklendi (nakdi-bagis) — amount tavan kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":1000000,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-10"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: amount=1.000.000 (999999.99 tavanının üstü) gecersiz_girdi ile reddedilir');        -- 31
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":999999.99,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-11","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — amount=999999.99 (üst sınır) ile başarılı');                                                    -- 32

-- (33)/(34) geçersiz tarih metni.
-- G99: kalem eklendi (nakdi-bagis) — tarih biçim kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"gecersiz-tarih","documentType":"makbuz","documentNo":"D-12"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: biçimsiz incomeDate gecersiz_girdi ile reddedilir (ham 22007 sızdırmaz)');           -- 33
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10.40,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-02","documentType":"makbuz","documentNo":"D-13","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — geçerli tarih ile başarılı');                                                                   -- 34

-- (35)/(36) geçersiz document_type.
-- G99: kalem eklendi (nakdi-bagis) — documentType kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"fis","documentNo":"D-14"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: geçersiz documentType (''fis'') gecersiz_girdi ile reddedilir');                    -- 35
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10.50,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"dekont","documentNo":"D-15","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — geçerli documentType (dekont) ile başarılı');                                                   -- 36

-- (37)/(38) boş document_no.
-- G99: kalem eklendi (nakdi-bagis) — documentNo kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":""}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: boş documentNo gecersiz_girdi ile reddedilir');                                     -- 37
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10.60,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-16","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — dolu documentNo ile başarılı');                                                                 -- 38

-- (39)/(40) 51 karakter document_no.
-- G99: kalem eklendi (nakdi-bagis) — documentNo uzunluk kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  format($$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', 'Test', 'amount', 10, 'category', 'bagis', 'kalem', 'nakdi-bagis', 'incomeDate', '2026-01-01',
      'documentType', 'makbuz', 'documentNo', %L))$$, repeat('9', 51)),
  'P0001', 'gecersiz_girdi', 'RPC save_income: 51 karakterlik documentNo gecersiz_girdi ile reddedilir');                          -- 39
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  format($$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    jsonb_build_object('description', 'Test', 'amount', 10.70, 'category', 'bagis', 'kalem', 'nakdi-bagis', 'incomeDate', '2026-01-01',
      'documentType', 'makbuz', 'documentNo', %L, 'locationId', '81201000-0000-0000-0000-000000000001'))$$, repeat('9', 50)),
  'RPC save_income: pozitif ikiz — 50 karakterlik (sınır) documentNo ile başarılı');                                               -- 40

-- (41)/(42) amount fail-closed — İKİ AYRI dal: anahtar EKSİK / JSON açık null.
-- G99: kalem eklendi (nakdi-bagis) — amount (anahtar eksik) kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-17"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: amount anahtarı EKSİK gecersiz_girdi ile reddedilir (fail-closed dal 1/2)');         -- 41
-- G99: kalem eklendi (nakdi-bagis) — amount (açık null) kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":null,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-18"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: amount JSON açık null (anahtar VAR) gecersiz_girdi ile reddedilir (fail-closed dal 2/2)'); -- 42
-- G99: kalem eklendi (nakdi-bagis) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10.80,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-19","locationId":"81201000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'RPC save_income: pozitif ikiz — geçerli sayısal amount kabul edilir');                                                          -- 43

-- (44) Aidat kapısı RPC negatifi: kalem='aidat' → gecersiz_girdi.
-- G99: kategori kapısı kalktı; aidat artık KALEM anahtarı olarak gönderilir (katalogda aidat kalemi YOK, K-A1) — ad kalem kapısına uyarlandı.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10,"category":"aidat","kalem":"aidat","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-20"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income: kalem=''aidat'' RPC kapısında gecersiz_girdi ile reddedilir (K-A1: katalogda aidat kalemi YOK)');            -- 44

-- (45) Aidat kapısı pozitif ikizi: 4 grubun kalemi sırayla kabul edilir.
-- G99: her tur kategorisine karşılık gelen kalem gönderilir (bagis→nakdi-bagis, kermes-oab→kermes-geliri, etkinlik→etkinlik-geliri, diger→diger-gelir).
do $$
declare
  v_cat text;
  v_id uuid;
begin
  foreach v_cat in array array['bagis','kermes-oab','etkinlik','diger'] loop
    select public.save_income(
      '81101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('description', 'Kategori-'||v_cat, 'amount', 5.00, 'category', v_cat,
        'kalem', case v_cat when 'bagis' then 'nakdi-bagis' when 'kermes-oab' then 'kermes-geliri'
                            when 'etkinlik' then 'etkinlik-geliri' else 'diger-gelir' end,
        'incomeDate', '2026-01-03', 'documentType', 'makbuz', 'documentNo', 'KAT-081-'||v_cat,
        'locationId', '81201000-0000-0000-0000-000000000001')
    ) into v_id;
    if v_id is null then
      raise exception 'save_income kategori % icin uuid donmedi', v_cat;
    end if;
  end loop;
end;
$$;
select ok(true, 'RPC save_income: K-A1 pozitif ikizi — dört grubun kalemleri (nakdi-bagis/kermes-geliri/etkinlik-geliri/diger-gelir) sırayla kabul edildi'); -- 45

-- (46) Başarı: audit_log 'income.saved' diff amount+category TAŞIR (İSTİSNA
-- — description/document_no YOK). Adım (17)'nin ürettiği satırı hedefler.
-- G99: diff artık kalem de taşır — tam eşitliğe 'kalem', 'nakdi-bagis' (#17'nin kalemi) eklendi.
select ok(
  exists (
    select 1 from audit_log
    where organization_id='81101010-1010-1010-1010-101010101011'
      and action='income.saved'
      and diff = jsonb_build_object('income_id', (diff->>'income_id')::uuid, 'amount', 77.77::numeric(12,2), 'category', 'bagis', 'kalem', 'nakdi-bagis')
  ),
  'save_income: audit_log income.saved diff amount+category+kalem TAŞIR (İSTİSNA — description/document_no YOK)');                      -- 46

-- ── Update dalı (K-A4: UI'da yok ama yazılır ve test edilir) ─────────

-- (47) yok olan id ile update → gecersiz_girdi.
-- G99: kalem eklendi (nakdi-bagis) — update dalı yok-id kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', '00000000-0000-0000-0000-000000000000',
    '{"description":"Yok","amount":10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-21"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income (update dalı, K-A4): yok olan id gecersiz_girdi ile reddedilir');                    -- 47

-- (48) silik id (inc3) ile update → gecersiz_girdi.
-- G99: kalem eklendi (nakdi-bagis) — update dalı silik-id kapısını hedefler, kalem kapısında ölmez.
select throws_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', '81601000-0000-0000-0000-000000000003',
    '{"description":"Silik hedef","amount":10,"category":"bagis","kalem":"nakdi-bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"D-22"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_income (update dalı, K-A4): BAŞTAN SİLİK id gecersiz_girdi ile reddedilir');                -- 48

-- (49) pozitif ikiz: geçerli update satırı GERÇEKTEN değiştirir.
-- G99: kalem eklendi (kermes-geliri) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_income('81101010-1010-1010-1010-101010101011', '81701000-0000-0000-0000-000000000001',
    '{"description":"Guncellendi","amount":333.33,"category":"kermes-oab","kalem":"kermes-geliri","incomeDate":"2026-02-02","documentType":"dekont","documentNo":"GNC-081-023"}'::jsonb)$$,
  'RPC save_income (update dalı, K-A4): owner MEVCUT geliri başarıyla günceller (hata fırlatmadı)');                               -- 49
select results_eq(
  $$select description, amount, category, document_type, document_no from incomes
    where id = '81701000-0000-0000-0000-000000000001'$$,
  $$values ('Guncellendi'::text, 333.33::numeric(12,2), 'kermes-oab'::text, 'dekont'::text, 'GNC-081-023'::text)$$,
  'save_income (update dalı, K-A4): MEVCUT satır DOĞRU güncellendi (results_eq)');                                                 -- 50
reset role;

-- ── delete_income ────────────────────────────────────────────────────

-- (51) KAPI 4: başka org'un id'siyle silme → gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee81-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_income('81101010-1010-1010-1010-101010101012','81701000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_girdi',
  'RPC delete_income: owner B81, org-A81''ın gelirini KENDİ org''uyla silemez (çapraz-kiracı izolasyon)');                         -- 51
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa81-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (52) pozitif ikiz: ilk silme lives_ok.
select lives_ok(
  $$select public.delete_income('81101010-1010-1010-1010-101010101011','81701000-0000-0000-0000-000000000001')$$,
  'RPC delete_income: owner başarıyla siler (hata fırlatmadı, K4 pozitif ikiz)');                                                  -- 52

-- (53) soft-silik satır RLS SELECT'te GÖRÜNMEZ.
select results_eq(
  $$select count(*)::int from incomes where id = '81701000-0000-0000-0000-000000000001'$$,
  array[0], 'delete_income: soft-silik satır RLS SELECT''te GÖRÜNMEZ');                                                            -- 53
reset role;

-- (54) satır GERÇEKTEN silinmedi — deleted_at DOLDU, tabloda hâlâ duruyor
-- (superuser bağlamı, RLS bypass) — "finansal kayıt yok edilmez" kanıtı.
select results_eq(
  $$select (deleted_at is not null) from incomes where id = '81701000-0000-0000-0000-000000000001'$$,
  $$values (true)$$,
  'delete_income: satır HARD-DELETE edilmedi, yalnız deleted_at dolduruldu (soft-delete, K4 pozitif ikiz)');                       -- 54

-- (55) çift-silme → gecersiz_durum.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa81-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.delete_income('81101010-1010-1010-1010-101010101011','81701000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_durum',
  'RPC delete_income: ÇİFT-SİLME (zaten silik) gecersiz_durum ile reddedilir');                                                    -- 55

-- (56) audit_log 'income.deleted' diff amount+category (SİLİNMEDEN ÖNCEKİ
-- değerler — 333.33/kermes-oab, adım 49'da güncellenmiş haliyle).
select ok(
  (select diff = jsonb_build_object('income_id', '81701000-0000-0000-0000-000000000001'::uuid,
                                     'amount', 333.33::numeric(12,2), 'category', 'kermes-oab')
   from audit_log where organization_id='81101010-1010-1010-1010-101010101011'
     and action='income.deleted' and entity_id='81701000-0000-0000-0000-000000000001'),
  'delete_income: audit_log income.deleted diff amount+category TAŞIR (silinmeden önceki değerler)');                              -- 56
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Grant matrisi — anon/authenticated.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$set local role anon; select count(*) from incomes$$,
  '42501', null, 'grant: anon incomes''i SELECT edemez (RLS grant seviyesinde kapalı)');                                           -- 57
select throws_ok(
  $$set local role anon; select public.save_income('81101010-1010-1010-1010-101010101011', null,
    '{"description":"Anon","amount":1,"category":"bagis","incomeDate":"2026-01-01","documentType":"makbuz","documentNo":"ANON-1"}'::jsonb)$$,
  '42501', null, 'grant: anon save_income''i ÇALIŞTIRAMAZ (execute grant''ı yok)');                                                -- 58
select throws_ok(
  $$set local role anon; truncate incomes$$,
  '42501', null, 'grant: anon incomes''i TRUNCATE edemez');                                                                        -- 59
select throws_ok(
  $$set local role authenticated; truncate incomes$$,
  '42501', null, 'grant: authenticated incomes''i TRUNCATE edemez');                                                               -- 60

-- (61) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

select * from finish();
rollback;
