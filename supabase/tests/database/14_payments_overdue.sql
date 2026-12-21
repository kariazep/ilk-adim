-- Aidat tahsilat + iptal + gecikme işaretleme: record_payment + cancel_invoice +
-- mark_overdue_invoices DEFINER RPC'leri + pg_cron zamanlaması.
-- Kaynak: Aşama 11 Görev 3 brief'i. Seed kalıbı: 13_fee_rpc.sql (AYNI kalıp,
-- bu dosyada BAĞIMSIZ kurulur — ayrı org önekleri '14...').
--
-- ÜÇ KAPI (record_payment + cancel_invoice, İKİSİNDE AYNI SIRA — 13_fee_rpc'nin
-- save_fee_plan/generate_invoices kalıbı BİREBİR): yetkisiz → abonelik_yok →
-- ozellik_yok. Alan ayrıştırma (invoice_id ve sonrası) her iki fonksiyonda da
-- kapılardan SONRA.
--
-- invoice_status_recompute sırası (brief'le birebir, DEĞİŞTİRİLEMEZ):
-- toplam >= amount → 'paid'; değilse due_date < İstanbul-bugün → 'overdue';
-- değilse toplam > 0 → 'partial'; değilse 'pending'. Bu yüzden test faturalarının
-- due_date'leri BİLİNÇLİ seçildi: geçmişe dönük olmayan (bugün/ileri) faturalar
-- 'partial' sonucu üretir; mark_overdue_invoices testinin saydığı iki fatura
-- DIŞINDA hiçbir fatura (status in ('pending','partial') and due_date < bugün)
-- koşuluna denk gelmez (aksi halde sayaç 2'den farklı çıkar).
--
-- Gece-flake düzeltmesi (Aşama 13 Görev 10, madde 5): fikstürdeki TÜM eski
-- (Postgres oturum saat dilimine bağlı, örtük) "bugün" kullanımları artık
-- invoice_status_recompute'un İÇİNDE kullandığı AYNI takvim kaynağıyla —
-- `(now() at time zone 'Europe/Istanbul')::date` — yazılıyor. Eski kullanım
-- oturumun VARSAYILAN saat dilimini (CI'da genelde UTC) esas alıyordu; o
-- dilim İstanbul DEĞİLSE, 21:00-24:00 UTC penceresinde "bugün" İstanbul'un
-- BİR GÜN GERİSİNDE kalıyor, bu da fikstürün "dünkü"/"bugünkü" diye kurduğu
-- due_date'lerle RPC'nin İÇİNDE hesapladığı İstanbul-bugünü arasında
-- UYUŞMAZLIK yaratıp mark_overdue_invoices/record_payment testlerini o
-- pencerede kırmızıya düşürüyordu. RPC gövdeleri BU migrasyonda DEĞİŞMEDİ,
-- yalnız test fikstürü.

begin;
create extension if not exists pgtap with schema extensions;
select plan(41); -- Y2-2: 49→45 — record_payment'ın (18, 19) ve cancel_invoice'ın (34, 35) "abonelik_yok" ve "ozellik_yok" iddiaları kalktı (abonelik ve özellik kapıları söküldü) · Y5-4b: 45→41 — teacher T ve parent F'nin "tahsilat kaydedemez" / "fatura iptal edemez" iddiaları (14, 15, 30, 31) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A14 (pro, features.fees=true): owner A, suspended admin E (Y5-4b: teacher T
--   ve parent F fikstürü çıktı). 5 çocuk: C1,C2,C3,C5,C6.
-- Org B14 (cross-tenant, abonelik YOK): owner B, 1 çocuk C_B + 1 fatura
--   (RPC ile DEĞİL, doğrudan — org A kimliğiyle erişilemediğini kanıtlamak için).
-- Org C14 (starter, features.fees=false): owner C — ozellik_yok kapısı için.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa14-0000-0000-0000-000000000001','authenticated','authenticated','owner-a14@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb14-0000-0000-0000-000000000001','authenticated','authenticated','owner-b14@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd14-0000-0000-0000-000000000001','authenticated','authenticated','owner-c14@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee14-0000-0000-0000-000000000001','authenticated','authenticated','suspended-a14@test.local', now());

insert into organizations (id, name, slug) values
  ('14101010-1010-1010-1010-101010101011','Okul A14','okul-a14-test'),
  ('14101010-1010-1010-1010-101010101012','Okul B14','okul-b14-test'),
  ('14101010-1010-1010-1010-101010101013','Okul C14','okul-c14-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('14101010-1010-1010-1010-101010101011','aaaaaa14-0000-0000-0000-000000000001','owner','active'),
  ('14101010-1010-1010-1010-101010101011','eeeeee14-0000-0000-0000-000000000001','admin','suspended'),
  ('14101010-1010-1010-1010-101010101012','bbbbbb14-0000-0000-0000-000000000001','owner','active'),
  ('14101010-1010-1010-1010-101010101013','dddddd14-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('14401000-0000-0000-0000-000000000001','14101010-1010-1010-1010-101010101011','Cocuk','Bir','2022-01-01','active'),
  ('14401000-0000-0000-0000-000000000002','14101010-1010-1010-1010-101010101011','Cocuk','Iki','2022-02-01','active'),
  ('14401000-0000-0000-0000-000000000003','14101010-1010-1010-1010-101010101011','Cocuk','Uc','2022-03-01','active'),
  ('14401000-0000-0000-0000-000000000005','14101010-1010-1010-1010-101010101011','Cocuk','Bes','2022-05-01','active'),
  ('14401000-0000-0000-0000-000000000006','14101010-1010-1010-1010-101010101011','Cocuk','Alti','2022-06-01','active');

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('144010b0-0000-0000-0000-000000000001','14101010-1010-1010-1010-101010101012','Cocuk','OrgB','2022-01-01','active');

-- ── Faturalar (doğrudan INSERT — üretim mekanizması Görev 2'nin konusu) ────
-- INV1: gelecek vadeli (bugün+30) — kısmi + tamamlayıcı ödeme + (sonra) paid→cancel testi.
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000001','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000001',
   ((now() at time zone 'Europe/Istanbul')::date + 30), 1000.00, 'pending');
-- INV2: bugün vadeli — tutar_asimi + "ödemeli→iptal_edilemez" testi.
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000002','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000002',
   (now() at time zone 'Europe/Istanbul')::date, 1000.00, 'pending');
-- INV3: ZATEN iptal edilmiş — "iptal faturaya ödeme" testi.
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000003','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000003',
   (now() at time zone 'Europe/Istanbul')::date, 500.00, 'cancelled');
-- INV5: bugün vadeli — alan doğrulaması negatifleri (method/paid_at/amount).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000005','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000005',
   (now() at time zone 'Europe/Istanbul')::date, 1000.00, 'pending');
-- INV6: bugün vadeli, ödemesiz — cancel_invoice başarı testi.
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000006','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000006',
   (now() at time zone 'Europe/Istanbul')::date, 500.00, 'pending');
-- INV12: bugün vadeli — paid_at=bugün+1 POZİTİF kabul testi (yalnız bugün+2 REDDİ
-- vardı; sınır değerin İZİN VERİLEN tarafı da ayrıca kanıtlanmalı — BULGU I1).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000012','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000006',
   (now() at time zone 'Europe/Istanbul')::date, 250.00, 'pending');
-- mark_overdue_invoices testi için özel faturalar:
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14501000-0000-0000-0000-000000000007','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000002',
   ((now() at time zone 'Europe/Istanbul')::date - 1), 300.00, 'pending'),   -- dünkü pending → overdue OLMALI
  ('14501000-0000-0000-0000-000000000008','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000003',
   ((now() at time zone 'Europe/Istanbul')::date - 1), 300.00, 'partial'),   -- dünkü partial → overdue OLMALI
  ('14501000-0000-0000-0000-000000000009','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000005',
   (now() at time zone 'Europe/Istanbul')::date, 300.00, 'pending'),         -- bugünkü pending → DEĞİŞMEMELİ
  ('14501000-0000-0000-0000-000000000010','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000006',
   ((now() at time zone 'Europe/Istanbul')::date - 1), 300.00, 'cancelled'), -- dünkü cancelled → DEĞİŞMEMELİ
  ('14501000-0000-0000-0000-000000000011','14101010-1010-1010-1010-101010101011','14401000-0000-0000-0000-000000000001',
   ((now() at time zone 'Europe/Istanbul')::date - 1), 800.00, 'overdue');   -- zaten overdue → tam ödemeyle 'paid'a dönmeli

-- Org B14'ün faturası — RPC ile DEĞİL, doğrudan (org A kimliğiyle erişilemediğini
-- kanıtlamak için). due_date=bugün (mark_overdue sayacını etkilememesi için).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('145010b0-0000-0000-0000-000000000001','14101010-1010-1010-1010-101010101012','144010b0-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 500.00, 'pending');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','record_payment', array['jsonb'], 'record_payment fonksiyonu var');                       -- 1
select has_function('public','cancel_invoice', array['jsonb'], 'cancel_invoice fonksiyonu var');                       -- 2
select has_function('public','mark_overdue_invoices', array[]::name[], 'mark_overdue_invoices fonksiyonu var');        -- 3
select has_extension('pg_cron', 'pg_cron uzantısı etkin');                                                              -- 4
select results_eq(
  $$select jobname from cron.job where jobname='mark-overdue-invoices'$$,
  array['mark-overdue-invoices'::text],
  'pg_cron: mark-overdue-invoices zamanlanmış');                                                                        -- 5

-- ════════════════════════════════════════════════════════════════════
-- record_payment: KABUL ÖLÇÜTÜ (kısmi → tamamlayıcı)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa14-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- G30 5/B: record_payment jsonb döndüğünden status ->> ile çıkarılıyor —
-- testin AMACI (dönüş durumu) değişmedi.
create temporary table pay1_res as
select (public.record_payment(
  jsonb_build_object(
    'organization_id','14101010-1010-1010-1010-101010101011',
    'invoice_id','14501000-0000-0000-0000-000000000001',
    'amount',400.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash','note','ilk taksit'
  )
))->>'status' as status;
select ok((select status='partial' from pay1_res), 'kısmi ödeme: dönüş ''partial''');                                  -- 6
select ok(
  (select status='partial' from invoices where id='14501000-0000-0000-0000-000000000001'),
  'kısmi ödeme: satırın status''u ''partial''');                                                                        -- 7

-- G30 5/B: record_payment jsonb döndüğünden status ->> ile çıkarılıyor —
-- testin AMACI (dönüş durumu) değişmedi.
create temporary table pay2_res as
select (public.record_payment(
  jsonb_build_object(
    'organization_id','14101010-1010-1010-1010-101010101011',
    'invoice_id','14501000-0000-0000-0000-000000000001',
    'amount',600.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','transfer'
  )
))->>'status' as status;
select ok((select status='paid' from pay2_res), 'tamamlayıcı ödeme: dönüş ''paid''');                                   -- 8
select ok(
  (select status='paid' from invoices where id='14501000-0000-0000-0000-000000000001'),
  'tamamlayıcı ödeme: satırın status''u ''paid''');                                                                     -- 9
select isnt_empty(
  $$select 1 from audit_log where action='payment.recorded'
    and entity_id='14501000-0000-0000-0000-000000000001'$$,
  'audit_log''a payment.recorded yazıldı');                                                                             -- 10

-- ════════════════════════════════════════════════════════════════════
-- record_payment: tutar_asimi (kalan 100'e 150 ödeme)
-- ════════════════════════════════════════════════════════════════════
select public.record_payment(
  jsonb_build_object(
    'organization_id','14101010-1010-1010-1010-101010101011',
    'invoice_id','14501000-0000-0000-0000-000000000002',
    'amount',900.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash'
  )
);
select throws_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000002',
      'amount',150.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash'))$$,
  'P0001','tutar_asimi','kalan 100''e 150 ödeme → tutar_asimi (fazla tahsilat yok)');                                   -- 11

-- ════════════════════════════════════════════════════════════════════
-- record_payment: iptal edilmiş faturaya ödeme → iptal_edilemez
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000003',
      'amount',100.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash'))$$,
  'P0001','iptal_edilemez','iptal edilmiş faturaya tahsilat yapılamaz');                                                -- 12

-- ════════════════════════════════════════════════════════════════════
-- record_payment: org B''nin faturasına org A kimliğiyle → fatura_bulunamadi
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','145010b0-0000-0000-0000-000000000001',
      'amount',100.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash'))$$,
  'P0001','fatura_bulunamadi','org A kimliğiyle org B''nin faturasına ödeme yapılamaz');                                -- 13

-- ════════════════════════════════════════════════════════════════════
-- record_payment: guard negatifleri (suspended/cross-tenant/
-- abonelik_yok/ozellik_yok — Global Kısıt: zorunlu negatifler AYNEN; Y5-4b: teacher /
-- parent çıktı, rol dışı üyelik yalnız duman dosyasında)
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"eeeeee14-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.record_payment(jsonb_build_object('organization_id','14101010-1010-1010-1010-101010101011'))$$,
  'P0001','yetkisiz','askıya alınmış üye tahsilat kaydedemez');                                                         -- 16

select set_config('request.jwt.claims','{"sub":"bbbbbb14-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.record_payment(jsonb_build_object('organization_id','14101010-1010-1010-1010-101010101011'))$$,
  'P0001','yetkisiz','org B''nin owner''ı org A''ya üye olmadan tahsilat kaydedemez (cross-tenant)');                   -- 17

select set_config('request.jwt.claims','{"sub":"aaaaaa14-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Y2-2: "abonelik iptalliyken tahsilat kaydedilemez" (18) ve "starter org tahsilat kaydedemez" (19) iddiaları
-- kalktı — abonelik ve özellik kapıları söküldü (numaralar yeniden yazılmaz).

-- ════════════════════════════════════════════════════════════════════
-- record_payment: alan doğrulaması negatifleri
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000005',
      'amount',100.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','iban'))$$,
  'P0001','gecersiz_girdi','method=''iban'' → gecersiz_girdi');                                                         -- 20

select throws_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000005',
      'amount',100.00,'paid_at',((now() at time zone 'Europe/Istanbul')::date + 2)::text,'method','cash'))$$,
  'P0001','gecersiz_girdi','paid_at bugün+2 → gecersiz_girdi');                                                         -- 21

-- BULGU I1 (hakemlik): sınır değerin İZİN VERİLEN tarafı da kanıtlanmalı — yalnız
-- reddi (yukarıda) yeterli değil. paid_at=bugün+1 kabul edilmeli (`v_paid_at >
-- v_today + 1` katı karşılaştırması, bugün+1'i DIŞLAMAZ).
select lives_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000012',
      'amount',250.00,'paid_at',((now() at time zone 'Europe/Istanbul')::date + 1)::text,'method','cash'))$$,
  'paid_at=bugün+1 KABUL edilir (sınırın izin verilen tarafı)');                                                        -- 22

select throws_ok(
  $$select public.record_payment(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000005',
      'amount',99999999999999999999,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash'))$$,
  'P0001','gecersiz_girdi','amount aşırı büyük (22003 sarmalı) → gecersiz_girdi');                                      -- 23

-- ════════════════════════════════════════════════════════════════════
-- cancel_invoice: KABUL ÖLÇÜTÜ (pending + ödemesiz → cancelled)
-- ════════════════════════════════════════════════════════════════════
select public.cancel_invoice(
  jsonb_build_object(
    'organization_id','14101010-1010-1010-1010-101010101011',
    'invoice_id','14501000-0000-0000-0000-000000000006'
  )
);
select ok(
  (select status='cancelled' from invoices where id='14501000-0000-0000-0000-000000000006'),
  'pending + ödemesiz fatura iptal edildi (status=cancelled)');                                                         -- 24
select isnt_empty(
  $$select 1 from audit_log where action='invoice.cancelled'
    and entity_id='14501000-0000-0000-0000-000000000006'$$,
  'audit_log''a invoice.cancelled yazıldı');                                                                            -- 25

-- ════════════════════════════════════════════════════════════════════
-- cancel_invoice: ödemeli / paid fatura → iptal_edilemez
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.cancel_invoice(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000002'))$$,
  'P0001','iptal_edilemez','ödemeli (partial) fatura iptal edilemez');                                                  -- 26

select throws_ok(
  $$select public.cancel_invoice(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','14501000-0000-0000-0000-000000000001'))$$,
  'P0001','iptal_edilemez','paid fatura iptal edilemez');                                                               -- 27

-- ════════════════════════════════════════════════════════════════════
-- cancel_invoice: org B''nin faturasına org A kimliğiyle → fatura_bulunamadi
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.cancel_invoice(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','145010b0-0000-0000-0000-000000000001'))$$,
  'P0001','fatura_bulunamadi','org A kimliğiyle org B''nin faturası iptal edilemez');                                   -- 28

-- ════════════════════════════════════════════════════════════════════
-- cancel_invoice: bozuk biçimli invoice_id → gecersiz_girdi (4''lü sarmalı)
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.cancel_invoice(jsonb_build_object(
      'organization_id','14101010-1010-1010-1010-101010101011',
      'invoice_id','not-a-uuid'))$$,
  'P0001','gecersiz_girdi','bozuk biçimli invoice_id → gecersiz_girdi');                                                -- 29

-- ════════════════════════════════════════════════════════════════════
-- cancel_invoice: guard negatifleri (Y2-2: yalnız yetkisiz kapısı kaldı, record_payment''le BİREBİR)
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"eeeeee14-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.cancel_invoice(jsonb_build_object('organization_id','14101010-1010-1010-1010-101010101011'))$$,
  'P0001','yetkisiz','askıya alınmış üye fatura iptal edemez');                                                         -- 32

select set_config('request.jwt.claims','{"sub":"bbbbbb14-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.cancel_invoice(jsonb_build_object('organization_id','14101010-1010-1010-1010-101010101011'))$$,
  'P0001','yetkisiz','org B''nin owner''ı org A''ya üye olmadan fatura iptal edemez (cross-tenant)');                   -- 33

select set_config('request.jwt.claims','{"sub":"aaaaaa14-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Y2-2: "abonelik iptalliyken fatura iptal edilemez" (34) ve "starter org fatura iptal edemez" (35) iddiaları
-- kalktı — abonelik ve özellik kapıları söküldü (numaralar yeniden yazılmaz).
reset role;

-- ════════════════════════════════════════════════════════════════════
-- mark_overdue_invoices(): KABUL ÖLÇÜTÜ
-- ════════════════════════════════════════════════════════════════════
create temporary table markod_res as select public.mark_overdue_invoices() as cnt;
select ok((select cnt=2 from markod_res), 'mark_overdue_invoices(): 2 fatura overdue işaretlendi');                     -- 36
select ok(
  (select status='overdue' from invoices where id='14501000-0000-0000-0000-000000000007'),
  'dünkü pending → overdue');                                                                                           -- 37
select ok(
  (select status='overdue' from invoices where id='14501000-0000-0000-0000-000000000008'),
  'dünkü partial → overdue');                                                                                           -- 38
select ok(
  (select status='pending' from invoices where id='14501000-0000-0000-0000-000000000009'),
  'bugünkü pending DEĞİŞMEDİ');                                                                                         -- 39
select ok(
  (select status='cancelled' from invoices where id='14501000-0000-0000-0000-000000000010'),
  'dünkü cancelled DEĞİŞMEDİ');                                                                                         -- 40

-- ════════════════════════════════════════════════════════════════════
-- overdue faturaya tam ödeme → recompute 'paid' (gecikmiş fatura kapatılabilir)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa14-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G30 5/B: record_payment jsonb döndüğünden status ->> ile çıkarılıyor —
-- testin AMACI (dönüş durumu) değişmedi. (Kart E5'in "iki ifade" saydığı
-- yerden BİR ÜÇÜNCÜSÜ — sayım dersi, AYNI mekanik düzeltme üçüncü kez
-- uygulandı; rapora not düşüldü.)
create temporary table pay_overdue_res as
select (public.record_payment(
  jsonb_build_object(
    'organization_id','14101010-1010-1010-1010-101010101011',
    'invoice_id','14501000-0000-0000-0000-000000000011',
    'amount',800.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash'
  )
))->>'status' as status;
select ok((select status='paid' from pay_overdue_res), 'overdue faturaya tam ödeme: dönüş ''paid''');                  -- 41
select ok(
  (select status='paid' from invoices where id='14501000-0000-0000-0000-000000000011'),
  'overdue faturaya tam ödeme: satırın status''u ''paid'' (overdue kapatıldı)');                                        -- 42
reset role;

-- ════════════════════════════════════════════════════════════════════
-- mark_overdue_invoices(): authenticated ÇAĞIRAMAZ (permission denied)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa14-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.mark_overdue_invoices()$$,
  '42501','permission denied for function mark_overdue_invoices',
  'authenticated rolüyle mark_overdue_invoices() çağrılamaz (client''e kapalı)');                                       -- 43
reset role;

-- ════════════════════════════════════════════════════════════════════
-- mark_overdue_invoices(): service_role ÇAĞIRABİLİR (grant doğrulaması)
-- ════════════════════════════════════════════════════════════════════
set local role service_role;
select lives_ok(
  $$select public.mark_overdue_invoices()$$,
  'service_role rolüyle mark_overdue_invoices() çağrılabilir (cron/servis erişimi)');                                   -- 44
reset role;

-- ════════════════════════════════════════════════════════════════════
-- anon: EXECUTE yok (üç fonksiyon da)
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select function_privs_are('public','record_payment', array['jsonb']::name[], 'anon', array[]::name[],
  'anon rolüne record_payment için EXECUTE yok');                                                                       -- 45
select function_privs_are('public','cancel_invoice', array['jsonb']::name[], 'anon', array[]::name[],
  'anon rolüne cancel_invoice için EXECUTE yok');                                                                       -- 46
select function_privs_are('public','mark_overdue_invoices', array[]::name[], 'anon', array[]::name[],
  'anon rolüne mark_overdue_invoices için EXECUTE yok');                                                                -- 47
reset role;

-- ════════════════════════════════════════════════════════════════════
-- authenticated: mark_overdue_invoices için EXECUTE yok (grant düzeyinde)
-- ════════════════════════════════════════════════════════════════════
select function_privs_are('public','mark_overdue_invoices', array[]::name[], 'authenticated', array[]::name[],
  'authenticated rolüne mark_overdue_invoices için EXECUTE yok (yalnız service_role)');                                 -- 48

-- ════════════════════════════════════════════════════════════════════
-- service_role: mark_overdue_invoices için EXECUTE VAR (grant düzeyinde)
-- ════════════════════════════════════════════════════════════════════
select function_privs_are('public','mark_overdue_invoices', array[]::name[], 'service_role', array['EXECUTE']::name[],
  'service_role rolüne mark_overdue_invoices için EXECUTE VAR');                                                        -- 49

select * from finish();
rollback;
