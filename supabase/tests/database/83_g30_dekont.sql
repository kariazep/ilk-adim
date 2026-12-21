begin;
create extension if not exists pgtap with schema extensions;
select plan(34); -- Y5-4b: 44→34 — rol dışı üyelik süpürmesi: muhasebe / öğretmen / iki veli üyeliği (org C83 veli üyeliği dahil) ile (10), V1, (12), Y6, Y10, (45), (47), (48), (49), (59) silindi; hasnt_function resolve_payment_receipt (3) durur · Y5-3: 44→44 — fees.manage muhasebeyi geçirmez: muhasebe belge ekleme (Y6) ve record_payment (49) olumluları yetkisiz'e çevrildi; Y7 belge sayımı 3→2; tahsilat fikstürleri (res6, pay8) kurucu ile · Y5-2: 45→44 — payment_receipts_parent_select düştü, veli1 olumlusu (9) kalktı · Y2-2: 62→60 — "abonelik iptalliyken dekont yuklenemez" (abonelik_yok) ve "starter org (fees:false) dekont kabul etmez" (ozellik_yok) iddiaları kalktı (abonelik ve özellik kapıları söküldü) · Y3-4a: 60→59 — mfa_aal2_kapisi varlık iddiası (#54) düştü · Y4-4: 59→58 — resolve_payment_receipt düştü: onay / ret / resolve kapısı iddiaları (23–37, 15 adet) ve anon ACL iddiası (56) kalktı (16 eksik); yönetici dalı Y1–Y15 eklendi (15 yeni); assert 3 "işlev var" → "işlev yok" oldu · Y4-5a: 58→56 — zil sayacından `dekont` anahtarı çıktı: get_pending_counts dekont sayacı iddiaları (2) kalktı; anahtarın yokluğunu 80 ölçüyor · Y4-10: 56→45 — submit_payment_receipt veli dalı kalktı: veli dalını ölçen 12 iddia (6–8, 11, 15–22) silindi, V1 (veli yetkisiz) eklendi

-- G30 Faz 5/B — payment_receipts (dekont) şeması + submit_payment_receipt
-- DEFINER RPC'si + K-B1 record_payment kapı
-- genişletmesi + K-B1'in E2 dönüşü (jsonb {status,payment_id}). Kalıp:
-- 81_g30_gelir.sql (lokasyon fikstür kalıbı — user_locations Y5-4'te kalktı + K4 sahte-yeşil
-- disiplini + UUID önek kalıbı) + 21_kura_tutanak.sql (storage.objects RLS
-- test idiyomu) + 14_payments_overdue.sql (record_payment çağrı kalıbı,
-- BOZULMADAN yeşil kalması gereken dosya — bu dosyada DOKUNULMADI).
--
-- Y4-4 (Belge ekle, 20261118120000_y4_belge_ekle.sql): resolve_payment_receipt
-- düştü (onay kuyruğu kalktı); submit_payment_receipt yönetici dalı kazandı
-- (fees.manage: kurucu / yönetici / muhasebe aidata ödeme belgesi ekler, satır
-- `onaylandi` doğar, tahsilat OLUŞTURMAZ). resolve iddiaları gerekçeli kalktı;
-- veli dalı iddiaları Y4-10'a dek durdu. Resolve'a dayanan iki kurulum adımı (INV3
-- reddi, INV6 onayı) ve sayaç davranış kilidindeki onay, postgres rolüyle
-- doğrudan UPDATE'e çevrildi (CHECK'i sağlayan aynı alanlar; sayaç bölümü ve
-- onun onay UPDATE'i Y4-5a'da dosyanın sonundan kalktı). Fikstüre bir
-- yönetici (admin, adadad83, L1+L2), iptal edilmiş fatura (INV9) ve org B
-- faturası (INVB1) eklendi; veli / öğretmen fikstürleri DURUR.
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): veli dalı da kalktı —
-- fees.manage izni olmayan her rol `yetkisiz` alır (V1 ve assert 12). Tablonun
-- YAŞAYAN kurallarını (veli / personel okuma politikaları, payment_id tekliği,
-- bekleyen kapısının yönetici dalında olmaması, soft-delete) ölçen iddialar
-- AYNEN durur; onların okuduğu eski veli belgeleri artık Kurulum'da postgres
-- rolüyle doğrudan eklenir (83601000-…-0001/3/4/6/7, hepsi `bekliyor`).
--
-- UUID öneki (dosya no 83): org A83 83101010-…-101011 (owner + admin,
-- 2 kampüs), org B83 …-101012 (yalnız owner, izolasyon hedefi).
-- Kullanıcılar aaaaaa83(owner) bbbbbb83(üyeliksiz, resolved_by) dddddd83
-- (üyeliksiz, submitted_by) ffffff83 (org B owner) adadad83(admin); Y5-4b:
-- teacher cccccc83 ve veli2 eeeeee83 kalktı. Lokasyonlar 83201010-…-0001(L1)/0002(L2). Çocuklar
-- 83301000-…-0001(C1,L1,veli1) 83301000-…-0002(C2,L2,veli1) 83301000-…-00b1
-- (org B'nin çocuğu). Faturalar 83401000-…-0001..0009.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa83-0000-0000-0000-000000000001','authenticated','authenticated','owner-a83@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb83-0000-0000-0000-000000000001','authenticated','authenticated','accounting-a83@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd83-0000-0000-0000-000000000001','authenticated','authenticated','veli1-a83@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffffff83-0000-0000-0000-000000000001','authenticated','authenticated','owner-b83@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','adadad83-0000-0000-0000-000000000001','authenticated','authenticated','admin-a83@test.local', now());

insert into organizations (id, name, slug) values
  ('83101010-1010-1010-1010-101010101011','Okul A83','okul-a83-test'),
  ('83101010-1010-1010-1010-101010101012','Okul B83','okul-b83-test'),
  ('83101010-1010-1010-1010-101010101013','Okul C83','okul-c83-test');

-- A83: otomatik Merkez silinir, kendi L1/L2'si kurulur (47_lokasyon_damga
-- kalıbı AYNEN).
delete from locations where organization_id = '83101010-1010-1010-1010-101010101011';
insert into locations (id, organization_id, name) values
  ('83201010-0000-0000-0000-000000000001','83101010-1010-1010-1010-101010101011','Kampus 1 A83'),
  ('83201010-0000-0000-0000-000000000002','83101010-1010-1010-1010-101010101011','Kampus 2 A83');

insert into organization_members (organization_id, user_id, role, status) values
  ('83101010-1010-1010-1010-101010101011','aaaaaa83-0000-0000-0000-000000000001','owner','active'),
  ('83101010-1010-1010-1010-101010101011','adadad83-0000-0000-0000-000000000001','admin','active'),
  ('83101010-1010-1010-1010-101010101012','ffffff83-0000-0000-0000-000000000001','owner','active'),
  ('83101010-1010-1010-1010-101010101013','ffffff83-0000-0000-0000-000000000001','owner','active');
-- Y5-4b: accounting, teacher ve iki veli üyeliği silindi. bbbbbb83 (eski
-- accounting; resolved_by) ve dddddd83 (eski veli1; submitted_by) hesapları
-- fikstür bağı olarak üyeliksiz durur; cccccc83 ve eeeeee83 kalktı.

-- Y5-4 (kampüs–hesap eşlemesi kalktı): user_locations tablosu yok;
-- current_location_ids kurucu ve yöneticiye (adadad83) okulun BÜTÜN
-- kampüslerini döner.

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('83301000-0000-0000-0000-000000000001','83101010-1010-1010-1010-101010101011',null,'Cocuk','Bir','2021-01-01','83201010-0000-0000-0000-000000000001'),
  ('83301000-0000-0000-0000-000000000002','83101010-1010-1010-1010-101010101011',null,'Cocuk','Iki','2021-02-01','83201010-0000-0000-0000-000000000002');
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('833010b0-0000-0000-0000-000000000001','83101010-1010-1010-1010-101010101012',null,'Cocuk','OrgB','2021-01-01');

-- veli1: YALNIZ C1+C2'nin velisi. veli2: HİÇBİR çocuğun velisi DEĞİL
-- (veli-çapraz negatif testinin ta kendisi).
insert into guardians (id, organization_id, full_name, phone) values
  ('83501000-0000-0000-0000-000000000001','83101010-1010-1010-1010-101010101011','Veli Bir','+905551110001'),
  ('83501000-0000-0000-0000-000000000002','83101010-1010-1010-1010-101010101011','Veli Iki','+905551110002');
insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001','83501000-0000-0000-0000-000000000001','anne'),
  ('83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000002','83501000-0000-0000-0000-000000000001','anne');

-- Faturalar — hepsi child_id türevli location_id (set_location_id_default
-- dal 1, çocuğun KENDİ location_id'sinden).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('83401000-0000-0000-0000-000000000001','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 1000.00, 'pending'),   -- INV1: ana onay akışı (L1)
  ('83401000-0000-0000-0000-000000000002','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 500.00, 'paid'),       -- INV2: ZATEN ödenmiş — gecersiz_durum
  ('83401000-0000-0000-0000-000000000003','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 300.00, 'pending'),    -- INV3: mükerrer bekleyen dekont
  ('83401000-0000-0000-0000-000000000004','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000002',
   (now() at time zone 'Europe/Istanbul')::date, 700.00, 'pending'),    -- INV4: kampüs (L2)
  ('83401000-0000-0000-0000-000000000005','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 400.00, 'pending'),    -- INV5: ret dalı (notsuz/notlu)
  ('83401000-0000-0000-0000-000000000006','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 600.00, 'pending'),    -- INV6: çift-onay (durum kilidi)
  ('83401000-0000-0000-0000-000000000007','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 200.00, 'pending'),    -- INV7: declaredAmount (K-B5)
  ('83401000-0000-0000-0000-000000000008','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 150.00, 'pending'),    -- INV8: K-B1 çifti (record_payment DOĞRUDAN)
  ('83401000-0000-0000-0000-000000000009','83101010-1010-1010-1010-101010101011','83301000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 250.00, 'cancelled');  -- INV9: Y4-4 iptal edilmiş fatura (L1)
-- Y4-4: org B'nin faturası (yönetici dalı okul izolasyonu hedefi).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('83401000-0000-0000-0000-0000000000b1','83101010-1010-1010-1010-101010101012','833010b0-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 900.00, 'pending');    -- INVB1

-- Y4-10: eski veli belgeleri (bekliyor) — son hane fatura numarasıdır.
insert into payment_receipts (id, organization_id, invoice_id, child_id, submitted_by, file_path, file_mime) values
  ('83601000-0000-0000-0000-000000000001','83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000001',
   '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/inv1/a.pdf','application/pdf'),
  ('83601000-0000-0000-0000-000000000003','83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000003',
   '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/inv3/a.pdf','application/pdf'),
  ('83601000-0000-0000-0000-000000000004','83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000004',
   '83301000-0000-0000-0000-000000000002','dddddd83-0000-0000-0000-000000000001','x/inv4/a.pdf','application/pdf'),
  ('83601000-0000-0000-0000-000000000006','83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000006',
   '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/inv6/a.pdf','application/pdf'),
  ('83601000-0000-0000-0000-000000000007','83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000007',
   '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/inv7/a.pdf','application/pdf');

-- ════════════════════════════════════════════════════════════════════
-- Yapı
-- ════════════════════════════════════════════════════════════════════
select has_table('public','payment_receipts', 'payment_receipts tablosu var');                                          -- 1
select has_function('public','submit_payment_receipt', array['uuid','uuid','jsonb'], 'submit_payment_receipt var');     -- 2
-- Y4-4 (F7): onay kuyruğu kalktı — işlev artık YOK.
select hasnt_function('public','resolve_payment_receipt', array['uuid','uuid','jsonb'], 'resolve_payment_receipt artik yok (Y4-4)'); -- 3
select has_function('public','record_payment', array['jsonb'], 'record_payment var (drop+create sonrasi)');             -- 4
select ok(
  (select file_size_limit = 10485760
   from storage.buckets where id = 'payment-receipts'),
  'payment-receipts kovasi 10 MB siniriyla var');                                                                        -- 5

-- ════════════════════════════════════════════════════════════════════
-- Veli-çapraz okuma: veli2 (C1'in velisi DEĞİL) göremez. Y5-2:
-- payment_receipts_parent_select düştü; veli1'in "kendi çocuğunun dekontunu
-- görür" olumlusu (9) kalktı.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (10) veli2, V1 veli1 ve (12) teacher iddiaları silindi (rol kapısı
-- bölümü boşaldı).

-- Y2-2: "abonelik iptalliyken dekont yuklenemez" (13, abonelik_yok) ve "starter org (fees:false) dekont kabul etmez"
-- (14, ozellik_yok) iddiaları ile 13'ün geçici senaryosu (aboneliği iptal edip geri alma) kalktı — abonelik ve özellik
-- kapıları söküldü; numaralar yeniden yazılmaz.
-- Org C83 fikstürü (dddddd83 veli1'in org C83'a 'parent' üyeliği, çocuk, veli ve bağ kaydı) Y2-4'e kadar yerinde durur.
-- Fikstür INSERT'leri postgres (RLS bypass) rolüyle yapılmalı — hâlâ authenticated
-- altındaysak organization_members'a yazma RLS'ce REDDEDİLİR (bu dosyanın
-- kendi ilk pgTAP koşumunda YAKALANDI ve düzeltildi).
reset role;
-- Y5-4b: dddddd83'ün org C83 'parent' üyeliği silindi.
insert into children (id, organization_id, first_name, last_name, birth_date, location_id) values
  ('83301000-0000-0000-0000-0000000000c1','83101010-1010-1010-1010-101010101013','Cocuk','C83','2021-01-01',
   (select id from locations where organization_id='83101010-1010-1010-1010-101010101013' limit 1));
insert into guardians (id, organization_id, full_name, phone) values
  ('83501000-0000-0000-0000-0000000000c1','83101010-1010-1010-1010-101010101013','Veli C83','+905551110099');
insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('83101010-1010-1010-1010-101010101013','83301000-0000-0000-0000-0000000000c1','83501000-0000-0000-0000-0000000000c1','anne');
set local role authenticated;

-- Y4-10: veli dalının girdi, durum, mükerrer bekleyen dekont ve declaredAmount
-- iddiaları (15–22) kalktı — dal söküldü, numaralar yeniden yazılmaz.

-- ════════════════════════════════════════════════════════════════════
-- Y4-4 (F7) — resolve_payment_receipt iddiaları (23–37) KALKTI: işlev düştü.
-- Onay → tahsilat zinciri (E6-1 / E6-2), çift onay kilidi, ret dalı (K-B2) ve
-- resolve'un kendi kapıları artık ölçülecek bir yol değildir. Tahsilat "Tahsilat
-- Gir" (record_payment) ile ayrıca girilir; record_payment'ın kapıları aşağıdaki
-- K-B1 çiftinde (47–50) ve 14_payments_overdue.sql'de durur. Eski numaralar
-- yeniden yazılmaz; yönetici dalının iddiaları Y1… etiketiyle sayılır.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- Y4-4 — submit_payment_receipt YÖNETİCİ DALI (F1–F4): fees.manage sahibi
-- (kurucu / yönetici / muhasebe) aidata ödeme belgesi ekler. Satır onaylandi
-- doğar, tahsilat OLUŞTURMAZ, "bekleyen dekont var" kapısı yoktur.
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temporary table yon1_res as
select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
  jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000002',
    'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000002/y1.pdf',
    'fileMime','application/pdf')) as id;
select ok((select id is not null from yon1_res), 'kurucu: ODENMIS faturaya (INV2) belge ekler, uuid doner (F3)');        -- Y1
-- Satır ve audit postgres rolüyle okunur (audit_log_select yalnız org.admin'e
-- açık; kanıt RLS'ten bağımsız kalsın).
reset role;
select ok(
  (select status = 'onaylandi' and resolved_by = 'aaaaaa83-0000-0000-0000-000000000001' and resolved_at is not null
      and payment_id is null and resolution_note is null and declared_amount is null
      and submitted_by = 'aaaaaa83-0000-0000-0000-000000000001'
      and child_id = '83301000-0000-0000-0000-000000000001'
   from payment_receipts where id = (select id from yon1_res)),
  'kurucu belgesi: onaylandi, resolved_by=kurucu, payment_id/not/beyan BOS, cocuk faturadan (F2)');                      -- Y2
select results_eq(
  $$select diff from audit_log where action = 'receipt.submitted' and entity_id = (select id from yon1_res)$$,
  $$select jsonb_build_object('receipt_id', (select id from yon1_res),
      'invoice_id', '83401000-0000-0000-0000-000000000002'::uuid, 'status', 'onaylandi', 'kayit', 'yonetici')$$,
  'audit receipt.submitted: diff = {receipt_id, invoice_id, status onaylandi, kayit yonetici}');                         -- Y3
select results_eq(
  $$select count(*)::int from payments where invoice_id = '83401000-0000-0000-0000-000000000002'$$,
  array[0], 'belge eklemek tahsilat OLUSTURMAZ (F2)');                                                                   -- Y4
set local role authenticated;

-- Yönetici (admin) aynı aidata İKİNCİ belgeyi ekler. Y5-3: fees.manage muhasebeyi geçirmez —
-- muhasebe (yalnız L1) kendi kampüsündeki aidata da belge EKLEYEMEZ; aidatta iki belge kalır.
select set_config('request.jwt.claims','{"sub":"adadad83-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000002',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000002/y2.png',
        'fileMime','image/png'))$$,
  'yonetici (admin): ayni aidata IKINCI belgeyi ekler (F3, F4)');                                                         -- Y5
-- Y5-4b: Y6 muhasebe iddiası silindi.
reset role;
select results_eq(
  $$select count(*)::int from payment_receipts
    where invoice_id = '83401000-0000-0000-0000-000000000002' and status = 'onaylandi' and deleted_at is null$$,
  array[2], 'INV2: iki belge (kurucu + yonetici) yan yana durur — bir aidata birden cok belge (F3)');                  -- Y7
set local role authenticated;

-- "Bekleyen dekont var" kapısı yönetici dalında YOK: INV3'te veli1'in bekleyen
-- dekontu (Kurulum) dururken kurucu belge ekler.
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000003',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000003/y4.pdf',
        'fileMime','application/pdf'))$$,
  'kurucu: bekleyen veli dekontu olan aidata da belge ekler (bekleyen kapisi yonetici dalinda yok)');                    -- Y8

-- Kampüs: kurucu (tüm kampüsler) L2 faturasına ekler × muhasebe (yalnız L1) EKLEYEMEZ.
select lives_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000004',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000004/y5.pdf',
        'fileMime','application/pdf'))$$,
  'kurucu: L2 kampusundeki aidata belge ekler (K4 pozitif, kampus kapisi cifti)');                                       -- Y9
-- Y5-4b: Y10 muhasebe iddiası silindi.

-- Girdi ve durum kapıları (kurucu bağlamında; her yük, test edilen alan dışında geçerli).
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-0000000000b1',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-0000000000b1/y7.pdf',
        'fileMime','application/pdf'))$$,
  'P0001','gecersiz_girdi','baska okulun (org B) faturasina belge eklenemez (okul izolasyonu)');                          -- Y11
select throws_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000009',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000009/y8.pdf',
        'fileMime','application/pdf'))$$,
  'P0001','gecersiz_durum','iptal edilmis (cancelled) aidata belge eklenemez (F3)');                                     -- Y12
select throws_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000002',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000002/y9.pdf',
        'fileMime','application/pdf','declaredAmount',100))$$,
  'P0001','gecersiz_girdi','yonetici belgesinde declaredAmount verilemez');                                              -- Y13
select throws_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000002',
        'filePath','83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000001/y10.pdf',
        'fileMime','application/pdf'))$$,
  'P0001','gecersiz_girdi','yol oneki BASKA faturayi (INV1) gosterirse gecersiz_girdi (yol sahteciligi)');               -- Y14
select throws_ok(
  $$select public.submit_payment_receipt('83101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('invoiceId','83401000-0000-0000-0000-000000000002',
        'filePath','83101010-1010-1010-1010-101010101012/83401000-0000-0000-0000-000000000002/y11.pdf',
        'fileMime','application/pdf'))$$,
  'P0001','gecersiz_girdi','yol oneki BASKA okulu (org B) gosterirse gecersiz_girdi (yol sahteciligi)');                 -- Y15

-- ════════════════════════════════════════════════════════════════════
-- payment_id tekliği (INV6). Y4-4: taban çizgisi eskiden resolve onayıydı
-- (assert 37, kalktı); şimdi tahsilat record_payment ile girilir (K-B1, muhasebe,
-- L1) ve veli1'in INV6 dekontu postgres rolüyle o tahsilata bağlanır (resolution_
-- check'in onaylandi dalı). Hedef satır kurucunun onaylandi belgesidir (yon1;
-- INV1 belgesi bekliyor kaldığından üzerine payment_id yazmak önce CHECK'e takılırdı).
-- Y5-3: tahsilatı muhasebe giremez (fees.manage) — fikstür adımı kurucu ile.
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temporary table res6_res as
select (public.record_payment(jsonb_build_object(
  'organization_id','83101010-1010-1010-1010-101010101011','invoice_id','83401000-0000-0000-0000-000000000006',
  'amount',600.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','transfer'))->>'payment_id')::uuid
  as payment_id;
-- payment_receipts'te authenticated icin HICBIR yazma policy'si yok (dosya
-- başı Tasarım Kararı) — bu UPDATE'i authenticated altında denemek RLS'e
-- (0 satır, sessiz) takılır, gerçek UNIQUE kısıtına HİÇ ULAŞMAZ; postgres'e
-- (RLS bypass) geçilir (bu dosyanın kendi bir önceki koşumunda YAKALANDI).
reset role;
update payment_receipts
   set status = 'onaylandi', resolved_by = 'bbbbbb83-0000-0000-0000-000000000001', resolved_at = now(),
       payment_id = (select payment_id from res6_res)
 where id = '83601000-0000-0000-0000-000000000006';
select throws_ok(
  $$update payment_receipts set payment_id=(select payment_id from res6_res)
      where id=(select id from yon1_res)$$,
  '23505', null,
  'AYNI payment_id IKI dekont satirina YAZILAMAZ (payment_receipts_payment_unique)');                                    -- 38

-- ════════════════════════════════════════════════════════════════════
-- CHECK bütünlüğü — payment_receipts_resolution_check: 3 gecersiz kombinasyon
-- ihlal × 3 gecerli kombinasyon kabul (postgres rolu, RLS bypass).
-- ════════════════════════════════════════════════════════════════════
reset role;
select throws_ok(
  $$insert into payment_receipts (organization_id, invoice_id, child_id, submitted_by, file_path, file_mime,
      status, resolved_by, resolved_at)
    values ('83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000008',
      '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/chk/a.pdf','application/pdf',
      'bekliyor','aaaaaa83-0000-0000-0000-000000000001',now())$$,
  '23514', null, 'CHECK: bekliyor + resolved_by DOLU → ihlal');                                                          -- 39
select throws_ok(
  $$insert into payment_receipts (organization_id, invoice_id, child_id, submitted_by, file_path, file_mime, status)
    values ('83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000008',
      '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/chk/b.pdf','application/pdf',
      'onaylandi')$$,
  '23514', null, 'CHECK: onaylandi + resolved_by/at BOS → ihlal');                                                       -- 40
select throws_ok(
  $$insert into payment_receipts (organization_id, invoice_id, child_id, submitted_by, file_path, file_mime,
      status, resolved_by, resolved_at)
    values ('83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000008',
      '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/chk/c.pdf','application/pdf',
      'reddedildi','aaaaaa83-0000-0000-0000-000000000001',now())$$,
  '23514', null, 'CHECK: reddedildi + resolution_note BOS → ihlal (K-B2)');                                              -- 41
select lives_ok(
  $$insert into payment_receipts (organization_id, invoice_id, child_id, submitted_by, file_path, file_mime, status)
    values ('83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000008',
      '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/chk/d.pdf','application/pdf',
      'bekliyor')$$,
  'CHECK: bekliyor + hepsi BOS → gecerli (K4 pozitif)');                                                                 -- 42
select lives_ok(
  $$insert into payment_receipts (organization_id, invoice_id, child_id, submitted_by, file_path, file_mime,
      status, resolved_by, resolved_at, resolution_note)
    values ('83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000008',
      '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/chk/e.pdf','application/pdf',
      'reddedildi','aaaaaa83-0000-0000-0000-000000000001',now(),'Not dolu')$$,
  'CHECK: reddedildi + not DOLU → gecerli (K4 pozitif)');                                                                -- 43
select lives_ok(
  $$insert into payment_receipts (organization_id, invoice_id, child_id, submitted_by, file_path, file_mime,
      status, resolved_by, resolved_at)
    values ('83101010-1010-1010-1010-101010101011','83401000-0000-0000-0000-000000000008',
      '83301000-0000-0000-0000-000000000001','dddddd83-0000-0000-0000-000000000001','x/chk/f.pdf','application/pdf',
      'onaylandi','aaaaaa83-0000-0000-0000-000000000001',now())$$,
  -- payment_id BİLEREK VERİLMEZ (payment_receipts_resolution_check''in
  -- onaylandi dalı payment_id''yi ZORUNLU KILMAZ — yalnız resolved_by/at;
  -- unique kısıtı zaten assert 38''de AYRI ve doğru test edildi, burada
  -- YALNIZ bu CHECK dalının kendisi doğrulanır, iki kısıt KARIŞTIRILMAZ).
  'CHECK: onaylandi + resolved_by/at DOLU (payment_id NULL kalabilir) → gecerli (K4 pozitif)');                          -- 44
delete from payment_receipts where file_path like 'x/chk/%';

-- ════════════════════════════════════════════════════════════════════
-- Kampüs (INV4, C2/L2) — accounting YALNIZ L1 erişimliyken L2 dekontunu
-- GÖREMEZ; owner (tüm lokasyonlar) GÖREBİLİR.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
-- Y5-4b: (45) accounting iddiası silindi.
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from payment_receipts where id='83601000-0000-0000-0000-000000000004'$$,
  array[1], 'owner (tum lokasyonlar): L2''nin dekontunu SELECT EDEBILIR (K4 pozitif)');                                  -- 46

-- ════════════════════════════════════════════════════════════════════
-- K-B1 çifti — record_payment DOĞRUDAN: teacher/parent ÇAĞIRAMAZ (negatif)
-- × accounting ÇAĞIRABİLİR (pozitif, fees.manage genişlemesinin ta kendisi).
-- Y5-3: fees.manage muhasebeyi geçirmez — accounting de ÇAĞIRAMAZ (49 olumsuza
-- döndü); 50'nin tahsilatı kurucu ile girilir (fikstür adımı).
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (47) teacher, (48) veli, (49) accounting record_payment iddiaları silindi.
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temporary table pay8_res as
select public.record_payment(jsonb_build_object(
  'organization_id','83101010-1010-1010-1010-101010101011','invoice_id','83401000-0000-0000-0000-000000000008',
  'amount',150.00,'paid_at',(now() at time zone 'Europe/Istanbul')::date::text,'method','cash')) as sonuc;
select isnt_empty(
  $$select 1 from payments where id=((select sonuc->>'payment_id' from pay8_res)::uuid)
      and invoice_id='83401000-0000-0000-0000-000000000008' and amount=150.00$$,
  'donen payment_id GERCEKTEN payments tablosunda var (E6-1 ikizi)');                                                    -- 50

-- ════════════════════════════════════════════════════════════════════
-- Storage — authenticated (org sahibi DAHIL) hicbir nesne goremez/yazamaz;
-- service_role gorebilir. Design Decision 2: bu kovaya HICBIR policy yok.
-- ════════════════════════════════════════════════════════════════════
reset role;
insert into storage.objects (bucket_id, name) values
  ('payment-receipts', '83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000001/gizli.pdf');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa83-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='payment-receipts' and name='83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000001/gizli.pdf'$$,
  array[0], 'storage: org sahibi (owner) DAHIL kimse payment-receipts''i SELECT EDEMEZ (policy yok)');                   -- 51
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('payment-receipts', '83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000001/yeni.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"',
  'storage: authenticated hic kimse payment-receipts''e ISTEMCIDEN INSERT EDEMEZ — yalniz service_role yazar');         -- 52
reset role;
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='payment-receipts' and name='83101010-1010-1010-1010-101010101011/83401000-0000-0000-0000-000000000001/gizli.pdf'$$,
  array[1], 'storage: service_role (postgres RLS bypass) nesneyi GOREBILIR (K4 pozitif)');                               -- 53

-- (54) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- ACL — anon HICBIR RPC'yi calistiramaz × authenticated calistirabilir.
-- ════════════════════════════════════════════════════════════════════
select function_privs_are('public','submit_payment_receipt', array['uuid','uuid','jsonb']::name[], 'anon', array[]::name[],
  'anon: submit_payment_receipt icin EXECUTE yok');                                                                      -- 55
-- (56) anon: resolve_payment_receipt ACL iddiası silindi (Y4-4): işlev düştü, yokluğu assert 3'te ölçülür.
select function_privs_are('public','record_payment', array['jsonb']::name[], 'anon', array[]::name[],
  'anon: record_payment icin EXECUTE yok (drop+create SONRASI da korunuyor)');                                           -- 57
select is(has_function_privilege('authenticated','public.submit_payment_receipt(uuid,uuid,jsonb)', 'execute'),
  true, 'authenticated: submit_payment_receipt CAGIRABILIR');                                                            -- 58

-- ════════════════════════════════════════════════════════════════════
-- Soft-delete — silinen satir SELECT'te YOK × tabloda hala DURUYOR
-- (K-B4: veli yalniz bekliyor durumundakini silebilir — bu bekci burada
-- doğrudan UPDATE ile simule edilir, EF'in kendi kapisi manage-payment-
-- receipts/index.ts'te, bu dosyanin kapsami DEGIL).
-- ════════════════════════════════════════════════════════════════════
-- authenticated'ın payment_receipts'e YAZMA policy'si yok — bu UPDATE'i
-- postgres (RLS bypass) ile yapmak GEREKİR, aksi halde RLS 0 satırı sessizce
-- etkiler ve deleted_at HİÇ YAZILMAZ (bu dosyanın kendi bir önceki koşumunda
-- YAKALANDI — assert 38 İLE AYNI kök neden).
reset role;
update payment_receipts set deleted_at = now() where id = '83601000-0000-0000-0000-000000000007';
-- Y5-4b: (59) veli1 kimliğiyle ölçülen SELECT iddiası silindi.
select isnt_empty(
  $$select 1 from payment_receipts where id='83601000-0000-0000-0000-000000000007'$$,
  'silinen satir TABLODA hala DURUYOR (soft-delete, gercek DELETE degil)');                                              -- 60

-- Y4-5a (2026-11-22): "Bekleyen dekont sayacı (get_pending_counts)" bölümü kalktı — zil
-- sayacından `dekont` anahtarı çıktı (20261122100000_y4_okundu_gostergeleri.sql). Bölümün iki
-- iddiası (sayaç 3 bekleyen veli dekontunu sayar; INV3 onaylanınca 3'ten 2'ye düşer) ve yalnız
-- ikincisine hizmet eden INV3 onay UPDATE'i silindi; anahtarın yokluğunu
-- 80_g30_bildirim_sayaclari.sql ölçer.

select * from finish();
rollback;
