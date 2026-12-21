-- G30 Faz 5/A Adım 1 — expenses belge kolonları + save_expense belge kapısı
-- + get_finance_summary gelir kırılımı pgTAP. Kaynak: görev kartı §4.4
-- zorunlu kapsam listesi + K-A2 (geriye dönük nullable) kararı. İskelet:
-- 40_expenses.sql (get_finance_summary fikstür/tarih stratejisi — SABİT
-- aralık, RPC testleri aralık DIŞINDA), 81_g30_gelir.sql (bu serinin UUID/
-- kampüs kalıbı).
--
-- UUID öneki (dosya no 82): org A82 82101010-…-101011 (owner, 2 kampüs).
-- Fikstür tarih stratejisi: özet/kırılım fikstürü SABİT aralıkta
-- (2025-01-01..2025-01-31, geniş kırılım testi için ayrıca ..2025-03-31);
-- belge-kapısı/düzenleme RPC testlerinin hedef satırları BİLEREK bu
-- aralığın DIŞINDA (2026-01-01) — test-sırası bağımsızlığı (40_expenses.sql
-- dersi AYNEN).
--
-- Tutarlar BİRBİRİNDEN FARKLI (kırılım sıralaması deterministik):
-- aidat(payment)=1000.00, bagis=200.00, kermes-oab=300.00, etkinlik=150.00
-- (BİLEREK Mart'ta — Ocak kırılımının "etkinlik YOK" negatifini kanıtlar),
-- diger=50.00, Kampus2 bagis=999.00 (p_location negatifinin hedefi).
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in AYNI dosyada
-- pozitif ikizi var.

begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa82-0000-0000-0000-000000000001','authenticated','authenticated','owner-a82@test.local', now());

insert into organizations (id, name, slug) values
  ('82101010-1010-1010-1010-101010101011','Okul A82','okul-a82-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('82101010-1010-1010-1010-101010101011','aaaaaa82-0000-0000-0000-000000000001','owner','active');

insert into locations (id, organization_id, name, is_active) values
  ('82201000-0000-0000-0000-000000000001','82101010-1010-1010-1010-101010101011','A82 Kampus 1', true),
  ('82201000-0000-0000-0000-000000000002','82101010-1010-1010-1010-101010101011','A82 Kampus 2', true);

insert into children (id, organization_id, location_id, first_name, last_name, birth_date, status) values
  ('82401000-0000-0000-0000-000000000001','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Cocuk82','Bir','2022-01-01','active');

-- Aidat (payments): tek fatura, Ocak'ta tam ödenmiş, Kampus1.
insert into invoices (id, organization_id, location_id, child_id, due_date, amount, status) values
  ('82801000-0000-0000-0000-000000000001','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   '82401000-0000-0000-0000-000000000001','2025-01-10',1000.00,'paid');
insert into payments (id, organization_id, location_id, invoice_id, amount, paid_at, method, received_by) values
  ('82901000-0000-0000-0000-000000000001','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   '82801000-0000-0000-0000-000000000001',1000.00,'2025-01-12','cash','aaaaaa82-0000-0000-0000-000000000001');

-- incomes (aidat dışı): 3 kategori Ocak'ta Kampus1, 1 kategori (etkinlik)
-- BİLEREK Mart'ta (Ocak kırılımının "yok" negatifi), 1 satır Kampus2
-- (p_location negatifinin hedefi).
insert into incomes (id, organization_id, location_id, description, amount, category,
                      income_date, document_type, document_no) values
  ('82601000-0000-0000-0000-000000000001','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Bagis Ocak','200.00','bagis','2025-01-05','makbuz','BAG-082-001'),
  ('82601000-0000-0000-0000-000000000002','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Kermes Ocak','300.00','kermes-oab','2025-01-06','fatura','KRM-082-002'),
  ('82601000-0000-0000-0000-000000000003','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Diger Ocak','50.00','diger','2025-01-08','dekont','DGR-082-003'),
  ('82601000-0000-0000-0000-000000000004','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Etkinlik Mart (aralik disi)','150.00','etkinlik','2025-03-15','makbuz','ETK-082-004'),
  ('82601000-0000-0000-0000-000000000005','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000002',
   'Bagis Kampus2 (p_location hedefi)','999.00','bagis','2025-01-09','makbuz','BAG-082-005');

-- expenses: exp_fixed KALICI (NULL belge, K-A2 backfill kanıtı — HİÇ
-- mutasyona uğramaz), exp_target (2026, aralık dışı — Düzenleme zorunluluğu
-- update testlerinin hedefi, NULL belge).
insert into expenses (id, organization_id, location_id, description, amount, category, expense_date,
                       document_type, document_no) values
  ('82701000-0000-0000-0000-000000000001','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Eski gider (backfill-free)','400.00','diger','2025-01-15',null,null),
  ('82701000-0000-0000-0000-000000000002','82101010-1010-1010-1010-101010101011','82201000-0000-0000-0000-000000000001',
   'Guncellenecek eski gider','111.11','diger','2026-01-01',null,null);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa82-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- Belge zorunluluğu — save_expense CREATE.
-- ════════════════════════════════════════════════════════════════════

-- (1) belgesiz create → gecersiz_girdi.
-- G99: kalem eklendi (diger-gider; category diger ile aynı grup) — çağrı belge kapısına ulaşsın; kalemsiz hâli kalem kapısında AYNI kodla ölüp sahte-yeşil kalırdı.
select throws_ok(
  $$select public.save_expense('82101010-1010-1010-1010-101010101011', null,
    '{"description":"Belgesiz","amount":10,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-02"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_expense: belgesiz (documentType/documentNo yok) gecersiz_girdi ile reddedilir (G30 belge kapısı)'); -- 1

-- (2) geçersiz document_type → gecersiz_girdi.
-- G99: kalem eklendi (diger-gider; category diger ile aynı grup) — çağrı documentType kapısına ulaşsın; kalem kapısında AYNI kodla ölüp sahte-yeşil kalmasın.
select throws_ok(
  $$select public.save_expense('82101010-1010-1010-1010-101010101011', null,
    '{"description":"Test","amount":10,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-02","documentType":"fis","documentNo":"X-1"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_expense: geçersiz documentType (''fis'') gecersiz_girdi ile reddedilir'); -- 2

-- (3) pozitif ikiz: belgeli create başarılı, iki kolon DOĞRU yazıldı.
-- G99: kalem eklendi (diger-gider; category diger ile aynı grup) — pozitif ikiz geçerli kalem taşır; kalemsiz do-blok kalem kapısında hata fırlatıp dosyayı düşürürdü.
do $$
declare
  v_id uuid;
begin
  select public.save_expense(
    '82101010-1010-1010-1010-101010101011', null,
    '{"description":"Belgeli gider","amount":33.33,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-02","documentType":"fatura","documentNo":"BLG-082-006","locationId":"82201000-0000-0000-0000-000000000001"}'::jsonb
  ) into v_id;
  perform set_config('pgtap.new_expense_id', v_id::text, false);
end;
$$;
select results_eq(
  format($$select document_type, document_no from expenses where id = %L$$, current_setting('pgtap.new_expense_id')::uuid),
  $$values ('fatura'::text, 'BLG-082-006'::text)$$,
  'RPC save_expense: pozitif ikiz — belgeli create başarılı, document_type/document_no DOĞRU yazıldı'); -- 3

-- ════════════════════════════════════════════════════════════════════
-- Geriye dönüklük (K-A2) — NULL-belgeli eski satır okunabilir VE gider
-- toplamına giriyor (aşağıdaki Özet birleşimi bölümünde aritmetik olarak
-- da kanıtlanır).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select (document_type is null and document_no is null) from expenses
    where id = '82701000-0000-0000-0000-000000000001'$$,
  $$values (true)$$,
  'K-A2: eski (backfill-free) exp_fixed satırı document_type/document_no NULL olarak OKUNABİLİR (geriye dönük doldurma YOK)'); -- 4

-- ════════════════════════════════════════════════════════════════════
-- Düzenleme zorunluluğu — NULL-belgeli eski satırı (exp_target) update.
-- ════════════════════════════════════════════════════════════════════

-- (5) belgesiz update → gecersiz_girdi.
-- G99: kalem eklendi (diger-gider; category diger ile aynı grup) — çağrı belge kapısına (K-A2 düzenleme zorunluluğu) ulaşsın; kalem kapısında AYNI kodla ölüp sahte-yeşil kalmasın.
select throws_ok(
  $$select public.save_expense('82101010-1010-1010-1010-101010101011', '82701000-0000-0000-0000-000000000002',
    '{"description":"Guncellenecek eski gider","amount":111.11,"category":"diger","kalem":"diger-gider","expenseDate":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC save_expense: NULL-belgeli eski satırı BELGESİZ update etmek gecersiz_girdi ile reddedilir (K-A2 düzenleme zorunluluğu)'); -- 5

-- (6) pozitif ikiz: belgeyle update başarılı, satır artık dolu.
-- G99: kalem eklendi (elektrik; grubu fatura-kira, category ile aynı) — pozitif ikiz geçerli kalem taşır.
select lives_ok(
  $$select public.save_expense('82101010-1010-1010-1010-101010101011', '82701000-0000-0000-0000-000000000002',
    '{"description":"Guncellendi","amount":222.22,"category":"fatura-kira","kalem":"elektrik","expenseDate":"2026-01-05","documentType":"makbuz","documentNo":"GNC-082-007"}'::jsonb)$$,
  'RPC save_expense: pozitif ikiz — belgeyle update başarılı'); -- 6
select results_eq(
  $$select document_type, document_no from expenses where id = '82701000-0000-0000-0000-000000000002'$$,
  $$values ('makbuz'::text, 'GNC-082-007'::text)$$,
  'K-A2 düzenleme: satır artık belge alanlarıyla DOLU'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- get_finance_summary — Özet birleşimi + Çift sayım + Kampüs
-- (2025-01-01..2025-01-31, Kampus1 daraltılmış).
-- ════════════════════════════════════════════════════════════════════

-- (8) toplam_gelir = payments(aidat 1000.00) + incomes(bagis200+kermes300+
-- diger50=550.00, etkinlik Mart HARİÇ, Kampus2 bagis HARİÇ) = 1550.00
-- (Özet birleşimi + Çift sayım: aidat payment''tan bir kez sayıldı, fazlası
-- değil).
select ok(
  (select (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31',
    '82201000-0000-0000-0000-000000000001')->>'toplam_gelir')::numeric = 1550.00),
  'get_finance_summary: toplam_gelir=1550.00 = payments(1000 aidat) + incomes(550 aidat-dışı) — çift sayım YOK'); -- 8

-- (9) gelir_kategori_dagilimi''nde aidat satırı = payment tutarı BİREBİR
-- (incomes''ta hiçbir satır category=''aidat'' taşımadığından çift sayım
-- YAPISAL OLARAK imkansız).
select ok(
  (select (jsonb_path_query_first(
      public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31','82201000-0000-0000-0000-000000000001')->'gelir_kategori_dagilimi',
      '$[*] ? (@.category == "aidat")') ->> 'toplam')::numeric = 1000.00),
  'get_finance_summary: gelir_kategori_dagilimi''nde aidat satırı = payment tutarı (1000.00) BİREBİR'); -- 9

-- (10) Kırılım negatifi: Ocak aralığında ''etkinlik'' kategorisi YOK (Mart''ta).
select ok(
  not (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31','82201000-0000-0000-0000-000000000001')->'gelir_kategori_dagilimi'
    @? '$[*] ? (@.category == "etkinlik")'),
  'get_finance_summary: Kırılım negatifi — Ocak aralığında ''etkinlik'' (Mart''ta) kırılımda YOK'); -- 10

-- (11) Kırılım pozitifi: geniş aralıkta (Ocak-Mart) 5 satır (aidat+4
-- kategori) DOĞRU toplamlarla, sıra `toplam desc, category` (kart kararı).
select ok(
  (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-03-31','82201000-0000-0000-0000-000000000001')->'gelir_kategori_dagilimi'
    = jsonb_build_array(
        jsonb_build_object('category','aidat','toplam',1000.00),
        jsonb_build_object('category','kermes-oab','toplam',300.00),
        jsonb_build_object('category','bagis','toplam',200.00),
        jsonb_build_object('category','etkinlik','toplam',150.00),
        jsonb_build_object('category','diger','toplam',50.00)
      )),
  'get_finance_summary: Kırılım pozitifi — geniş aralıkta 5 satır (aidat+4 kategori) DOĞRU toplam, sıra toplam desc,category'); -- 11

-- (12) Kampüs negatifi: p_location=Kampus1 daraltılmış çağrıda Kampus2''nin
-- bagis satırı (999.00) YOK (toplam_gelir zaten 1550.00, 2549.00 DEĞİL).
select ok(
  (select (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31',
    '82201000-0000-0000-0000-000000000001')->>'toplam_gelir')::numeric <> 2549.00),
  'get_finance_summary: Kampüs negatifi — p_location=Kampus1 daraltılmışken Kampus2''nin geliri toplama GİRMEZ'); -- 12

-- (13) Kampüs pozitifi: p_location=NULL (daraltılmamış) çağrıda Kampus2''nin
-- geliri toplamda VAR (1550.00+999.00=2549.00).
select ok(
  (select (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31', null)
    ->>'toplam_gelir')::numeric = 2549.00),
  'get_finance_summary: Kampüs pozitifi — p_location=NULL''da Kampus2''nin geliri toplamda VAR (2549.00)'); -- 13

-- (14) tahsilat_orani: incomes''un varlığı bu formülü ETKİLEMEZ (K-A3) —
-- yalnız invoices''tan 1000.00/1000.00*100=100.00.
select ok(
  (select (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31',
    '82201000-0000-0000-0000-000000000001')->>'tahsilat_orani')::numeric = 100.00),
  'get_finance_summary: tahsilat_orani=100.00 — yalnız invoices''tan hesaplanır, incomes''un varlığı DEĞİŞTİRMEZ (K-A3)'); -- 14

-- (15) ORAN KURALI: 0-100 puan aralığında.
select ok(
  (select (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31',
    '82201000-0000-0000-0000-000000000001')->>'tahsilat_orani')::numeric between 0 and 100),
  'get_finance_summary: ORAN KURALI — tahsilat_orani 0-100 aralığında'); -- 15

-- (16) net = toplam_gelir - toplam_gider — DEĞİŞMEDİ (formül aynı, yalnız
-- toplam_gelir''in içeriği büyüdü): 1550.00 - 400.00 = 1150.00
-- (exp_fixed 400.00 tek gider — exp_target 2026''da, aralık dışı).
select ok(
  (select (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31',
    '82201000-0000-0000-0000-000000000001')->>'net')::numeric = 1150.00),
  'get_finance_summary: net=1150.00 (1550.00-400.00) — formül DEĞİŞMEDİ'); -- 16

-- (17) kategori_dagilimi (GİDER, DEĞİŞMEYEN anahtar adı/şekli): tek satır,
-- diger=400.00 (exp_fixed).
select ok(
  (public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31','82201000-0000-0000-0000-000000000001')->'kategori_dagilimi'
    = jsonb_build_array(jsonb_build_object('category','diger','toplam',400.00))),
  'get_finance_summary: kategori_dagilimi (GİDER) anahtar adı/şekli DEĞİŞMEDİ — diger=400.00'); -- 17

reset role;

-- ════════════════════════════════════════════════════════════════════
-- ACL regresyonu — G27 KRİTİK kök nedeni: create-or-replace sonrası anon
-- grant''ının SIZMADIĞI kanıtı.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$set local role anon; select public.save_expense('82101010-1010-1010-1010-101010101011', null,
    '{"description":"Anon","amount":1,"category":"diger","expenseDate":"2026-01-01","documentType":"makbuz","documentNo":"ANON-1"}'::jsonb)$$,
  '42501', null, 'ACL: anon save_expense''i ÇALIŞTIRAMAZ (create-or-replace SONRASI grant sızıntısı YOK)'); -- 18
select throws_ok(
  $$set local role anon; select public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31')$$,
  '42501', null, 'ACL: anon get_finance_summary''ı ÇALIŞTIRAMAZ (create-or-replace SONRASI grant sızıntısı YOK)'); -- 19

-- (20) pozitif ikiz: authenticated get_finance_summary''ı ÇALIŞTIRABİLİR
-- (save_expense''in authenticated başarısı zaten adım 3/6''da kanıtlı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa82-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.get_finance_summary('82101010-1010-1010-1010-101010101011','2025-01-01','2025-01-31')$$,
  'ACL pozitif ikiz: authenticated get_finance_summary''ı ÇALIŞTIRABİLİR'); -- 20
reset role;

select * from finish();
rollback;
