begin;
create extension if not exists pgtap with schema extensions;
-- Y4-1 (2026-11-17, 20261117100000_y4_tasinanlar_kapilar.sql): plan(114) →
-- plan(119). log_data_export'a `org.privacy` yönetici dalı eklendi; dosya
-- sonundaki Bölüm L beş iddia ekler (owner kendi okulunun çocuğunda lives_ok,
-- audit kapsam=yonetici_cocuk_paketi, owner başka okulun çocuğunda yetkisiz,
-- öğretmen yetkisiz, data.exported sigortası). I6 (owner, p_child_id=>null →
-- yetkisiz) aynen kalır.
-- Y4-3 (2026-11-18, 20261118110000_y4_mazeret_kvkk_kayit.sql): plan(119) →
-- plan(130). Yeni record_kvkk_request (yöneticinin veli adına talep kaydı,
-- `org.privacy`); dosya sonundaki Bölüm M on bir iddia ekler.
-- Y5-2 (2026-12-07, 20261208100000_y5_veli_tarafi.sql): plan(130) →
-- plan(107). create_kvkk_request ve log_data_export veli zinciri düştü:
-- C-ek (45), F1-F6b (47-61), H17a/H17b/H18 (84-86) ve I1-I3b (91-94) kalktı;
-- F'nin açtığı dört talep doğrudan insert'e çevrildi; I9 ve L5 sigorta
-- beklentileri 2→0 ve 3→1. Sondaki numara yorumları eski numaraları korur.
-- Y5-3 (20261209100000): plan(107) → plan(107). C19 (accounting kısıtsız faturayı
-- görür) ve J8 (teacher org-geneli staff_members görür) olumsuza çevrildi.
-- Y5-3b (20261210100000_y5_hesap_bagi_kolonlari.sql): plan(107) → plan(107).
-- staff_members_kendi_select, staff_leaves_kendi_select ve staff_members.user_id
-- düştü: J0 fikstüründen user_id köprüsü çıktı; J1 ve J3 (accounting KENDİ
-- personel / izin satırını görür) "GÖREMEZ"e çevrildi.
-- Y5-4b: plan(107) → plan(92). Rol dışı üyelik süpürmesi: accounting, veli ve
-- öğretmen üyelikleri ile C11, C13, C15, C17, C19, I5, I7, J1–J5, J8, L4, M5
-- silindi; sigorta#0 beklenen değeri 5→3.
select plan(92); -- Y5-4b: 107→92 — rol dışı üyelik süpürmesi (ayrıntı yukarıda)

-- G26 Bölüm 6 Görev 1 — veri sahibi hakları zincirinin İLK görevi: erişim
-- kısıtlama (D1). Kaynak: G26 Bölüm 6 Görev 1 görev kartı (Opus) §3.2.
-- İskelet: 72_g26_saklama.sql başlık yorumu (başlık/K4/plan(N) biçimi), Bölüm D
-- (`set local role service_role` + fonksiyon çağrısı kalıbı), Bölüm E
-- (RLS izolasyon `set local role authenticated` + `set_config` kalıbı).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI dosyada
-- eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA ve her senaryo
-- grubundan sonra org-scoped satır-sayısı sigorta assert'i VAR.
--
-- Fikstür: org A73 (owner + admin, ikisi de `status='active'`; Y5-4b:
-- accounting ve veli üyelikleri kalktı, cccccc73 hesabı üyeliksiz durur) + org B73 (owner, çapraz-kiracı hedefi). retention_policies
-- 'ayrilan_cocuk' süresi = 1 ay (org A73). İki çocuk: c_target (deleted_at
-- 1 yıl önce — süresi DOLMUŞ, imha hedefi) + c_control (deleted_at NULL —
-- hiç silinmemiş, imhaya HİÇ GİRMEZ, K4 pozitif eşi). c_target'e 1 fatura +
-- 1 tahsilat; c_control'a 1 kontrol fatura (kısıtlanmayacak). Veli A73,
-- c_target'in guardian bağıyla bağlanır (child_guardians) — imha sonrası bu
-- bağ `children` satırıyla birlikte cascade ile gider, veli assert'i bu
-- yüzden ÇİFT nedenle (RESTRICTIVE kapı + guardian bağının kendisinin
-- gitmesi) boş döner — bu BEKLENEN davranıştır, ilgili assert'te belirtilir.
--
-- UUID öneki (dosya no 73): kullanıcılar aaaaaa73…/bbbbbb73…/cccccc73…/
-- dddddd73…/eeeeee73…; org A73 73101010-…-101011 (owner+admin+accounting+
-- veli), org B73 …101012 (owner, çapraz-kiracı).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa73-0000-0000-0000-000000000001','authenticated','authenticated','owner-a73@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb73-0000-0000-0000-000000000001','authenticated','authenticated','admin-a73@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc73-0000-0000-0000-000000000001','authenticated','authenticated','accounting-a73@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd73-0000-0000-0000-000000000001','authenticated','authenticated','owner-b73@test.local', now());

insert into organizations (id, name, slug) values
  ('73101010-1010-1010-1010-101010101011','Okul A73','okul-a73-test'),
  ('73101010-1010-1010-1010-101010101012','Okul B73','okul-b73-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('73101010-1010-1010-1010-101010101011','aaaaaa73-0000-0000-0000-000000000001','owner','active'),
  ('73101010-1010-1010-1010-101010101011','bbbbbb73-0000-0000-0000-000000000001','admin','active'),
  ('73101010-1010-1010-1010-101010101012','dddddd73-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from organization_members
     where organization_id in ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010101012')$$,
  array[3], 'sigorta#0: fikstur sonrasi organization_members satir sayisi 3 (Y5-4b: 5->3, accounting ve veli uyelikleri kalkti)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı — invoices.child_id nullable + FK set null + iki restricted_at
--    kolonu. Veri fikstürüne BAĞIMSIZ, şema-seviyesi kanıtlar.
-- ════════════════════════════════════════════════════════════════════
select col_is_null('public','invoices','child_id',
  'Yapi: invoices.child_id NULLABLE (D1 -- cascade yerine set null icin sart)'); -- 2

select ok(
  exists(select 1 from pg_constraint where conname='invoices_child_id_fkey' and confdeltype='n'),
  'Yapi: invoices_child_id_fkey confdeltype=n (ON DELETE SET NULL, cascade DEGIL)'); -- 3

select has_column('public','invoices','restricted_at','Yapi: invoices.restricted_at kolonu var'); -- 4
select has_column('public','payments','restricted_at','Yapi: payments.restricted_at kolonu var'); -- 5

-- ════════════════════════════════════════════════════════════════════
-- B. Purge davranışı — mali kayıt SİLİNMEZ, KISITLANIR.
-- ════════════════════════════════════════════════════════════════════

insert into retention_policies (organization_id, data_category, retention_months) values
  ('73101010-1010-1010-1010-101010101011','ayrilan_cocuk', 1);

insert into guardians (id, organization_id, full_name, phone) values
  ('73101010-1010-1010-1010-101010103001','73101010-1010-1010-1010-101010101011','Veli A73','+905000000073');

insert into children (id, organization_id, first_name, last_name, birth_date, deleted_at) values
  ('73101010-1010-1010-1010-101010104001','73101010-1010-1010-1010-101010101011','Hedef','CocukA73','2021-01-01', now() - interval '1 year'),
  ('73101010-1010-1010-1010-101010104002','73101010-1010-1010-1010-101010101011','Kontrol','CocukA73','2021-01-01', null);

insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010104001','73101010-1010-1010-1010-101010103001','anne');

insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('73101010-1010-1010-1010-101010105001','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010104001', current_date - 5, 5000.00, 'pending'),
  ('73101010-1010-1010-1010-101010105002','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010104002', current_date - 5, 5000.00, 'pending');

insert into payments (id, organization_id, invoice_id, amount, paid_at, method, received_by) values
  ('73101010-1010-1010-1010-101010106001','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010105001', 2000.00, current_date, 'cash', 'aaaaaa73-0000-0000-0000-000000000001');

select is(
  (select count(*)::int from children where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (B0): fikstur sonrasi org A73 children satir sayisi 2 (hedef+kontrol)'); -- 6
select is(
  (select count(*)::int from invoices where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (B0): fikstur sonrasi org A73 invoices satir sayisi 2 (hedef+kontrol)'); -- 7
select is(
  (select count(*)::int from payments where organization_id='73101010-1010-1010-1010-101010101011'),
  1, 'sigorta (B0): fikstur sonrasi org A73 payments satir sayisi 1'); -- 8

-- ─── Çağrı #1 — hedef çocuk imha edilir; fatura/tahsilat SİLİNMEZ, KISITLANIR. ───
set local role service_role;
select is(public.purge_departed_children(), 1,
  'call#1: sure DOLMUS hedef cocuk silinir -> donus degeri 1'); -- 9
reset role;

select is(
  (select count(*)::int from children where id='73101010-1010-1010-1010-101010104001'),
  0, 'brief#4: hedef cocuk satiri GITTI (imha edildi)'); -- 10
select is(
  (select count(*)::int from invoices where id='73101010-1010-1010-1010-101010105001'),
  1, 'brief#5 (ANA IDDIA): hedef fatura satiri DURUYOR (silinmedi)'); -- 11
select is(
  (select child_id is null from invoices where id='73101010-1010-1010-1010-101010105001'),
  true, 'brief#6a: hedef fatura child_id NULL a set edildi'); -- 12
select is(
  (select restricted_at is not null from invoices where id='73101010-1010-1010-1010-101010105001'),
  true, 'brief#6b: hedef fatura restricted_at DOLU'); -- 13
select is(
  (select count(*)::int from payments where id='73101010-1010-1010-1010-101010106001'),
  1, 'brief#7a: hedef tahsilat satiri DURUYOR (silinmedi)'); -- 14
select is(
  (select restricted_at is not null from payments where id='73101010-1010-1010-1010-101010106001'),
  true, 'brief#7b: hedef tahsilat restricted_at DOLU'); -- 15
select is(
  (select restricted_at is null from invoices where id='73101010-1010-1010-1010-101010105002'),
  true, 'brief#8 (K4 pozitif esi): kontrol fatura restricted_at NULL (kisitlanmadi)'); -- 16

select is(
  (select count(*)::int from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011' and action='data.deleted'),
  1, 'brief#9a: audit_log data.deleted icin org A73 basina TEK satir'); -- 17
select is(
  (select (diff->>'kisitlanan_fatura') from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011' and action='data.deleted'),
  '1', 'brief#9b: diff.kisitlanan_fatura=1'); -- 18
select is(
  (select (diff->>'kisitlanan_odeme') from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011' and action='data.deleted'),
  '1', 'brief#9c: diff.kisitlanan_odeme=1'); -- 19

select is(
  (select count(*)::int from invoices where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (B1): call#1 sonrasi org A73 invoices satir sayisi HALA 2 (SILINMEDI)'); -- 20
select is(
  (select count(*)::int from payments where organization_id='73101010-1010-1010-1010-101010101011'),
  1, 'sigorta (B1): call#1 sonrasi org A73 payments satir sayisi HALA 1 (SILINMEDI)'); -- 21
select is(
  (select count(*)::int from children where organization_id='73101010-1010-1010-1010-101010101011'),
  1, 'sigorta (B1): call#1 sonrasi org A73 children satir sayisi 1 (yalniz kontrol kaldi)'); -- 22

-- ─── İdempotentlik (brief#10) — restricted_at damgası ikinci koşuda TAZELENMEZ. ───
create temp table t73_once_snapshot as
  select id, restricted_at from invoices where id='73101010-1010-1010-1010-101010105001'
  union all
  select id, restricted_at from payments where id='73101010-1010-1010-1010-101010106001';

set local role service_role;
select is(public.purge_departed_children(), 0,
  'brief#10a: ikinci kosu 0 doner (hedef cocuk zaten silindi, bir daha secilemez)'); -- 23
reset role;

select is(
  (select restricted_at from invoices where id='73101010-1010-1010-1010-101010105001'),
  (select restricted_at from t73_once_snapshot where id='73101010-1010-1010-1010-101010105001'),
  'brief#10b: hedef fatura restricted_at damgasi ikinci kosudan sonra DEGISMEDI'); -- 24
select is(
  (select restricted_at from payments where id='73101010-1010-1010-1010-101010106001'),
  (select restricted_at from t73_once_snapshot where id='73101010-1010-1010-1010-101010106001'),
  'brief#10c: hedef tahsilat restricted_at damgasi ikinci kosudan sonra DEGISMEDI'); -- 25
select is(
  (select count(*)::int from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011' and action='data.deleted'),
  1, 'idempotans sigortasi: audit_log data.deleted TEKRAR YAZILMADI (hala 1 satir)'); -- 26

-- ════════════════════════════════════════════════════════════════════
-- C. RESTRICTIVE erişim kapısı — kısıtlı satır yalnız owner'a (org.audit)
--    görünür. Kalıp: 72_g26_saklama.sql Bölüm E (`set local role
--    authenticated` + `set_config` + her blok sonunda `reset role`).
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: C11 (27) accounting ve C13 (29) veli iddiaları silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from invoices where id='73101010-1010-1010-1010-101010105001'),
  0, 'C12 (negatif): admin kisitli faturayi GOREMEZ (org.audit YALNIZ owner - G55)'); -- 28
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from invoices where id='73101010-1010-1010-1010-101010105001'),
  1, 'C14 (K4 pozitif esi): owner kisitli faturayi GORUR (org.audit)'); -- 30
reset role;

-- Y5-4b: C15 (31) accounting ve C17 (33) veli iddiaları silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from payments where id='73101010-1010-1010-1010-101010106001'),
  0, 'C16 (negatif): admin kisitli tahsilati GOREMEZ (org.audit YALNIZ owner - G55)'); -- 32
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from payments where id='73101010-1010-1010-1010-101010106001'),
  1, 'C18 (K4 pozitif esi): owner kisitli tahsilati GORUR (org.audit)'); -- 34
reset role;

-- Y5-4b: C19 (35) accounting iddiası silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from invoices where id='73101010-1010-1010-1010-101010105001'),
  0, 'C20 (capraz-org): B73 owner''i A73 nin kisitli faturasini GOREMEZ'); -- 36
reset role;

select is(
  (select count(*)::int from invoices where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (C): Bolum C RLS okumalari sonrasi org A73 invoices satir sayisi HALA 2'); -- 37
select is(
  (select count(*)::int from payments where organization_id='73101010-1010-1010-1010-101010101011'),
  1, 'sigorta (C): Bolum C RLS okumalari sonrasi org A73 payments satir sayisi HALA 1'); -- 38

-- ════════════════════════════════════════════════════════════════════
-- D. mark_overdue_invoices() — kısıtlı fatura 'overdue'ya taşınmaz
--    (RESTRICTIVE kapı DEFINER fonksiyonu durdurmadığı için kısıt AÇIKÇA
--    fonksiyon gövdesine yazıldı).
-- ════════════════════════════════════════════════════════════════════

set local role service_role;
select is(public.mark_overdue_invoices(), 1,
  'D-cagri: yalniz kisitlanmamis kontrol fatura overdue ya tasindi -> donus 1'); -- 39
reset role;

select is(
  (select status from invoices where id='73101010-1010-1010-1010-101010105001'),
  'pending', 'D21: kisitli + due_date gecmis fatura -> status HALA pending (atlandi)'); -- 40
select is(
  (select status from invoices where id='73101010-1010-1010-1010-101010105002'),
  'overdue', 'D22 (K4 pozitif esi): kisitlanmamis + due_date gecmis fatura -> status overdue oldu'); -- 41

-- ════════════════════════════════════════════════════════════════════
-- E. Son sigortalar — tüm senaryolar sonrası nihai satır sayısı.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from invoices where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (final): tum senaryolar sonrasi org A73 invoices satir sayisi 2 (hicbiri SILINMEDI)'); -- 42
select is(
  (select count(*)::int from payments where organization_id='73101010-1010-1010-1010-101010101011'),
  1, 'sigorta (final): tum senaryolar sonrasi org A73 payments satir sayisi 1 (SILINMEDI)'); -- 43
select is(
  (select count(*)::int from children where organization_id='73101010-1010-1010-1010-101010101011'),
  1, 'sigorta (final): tum senaryolar sonrasi org A73 children satir sayisi 1 (yalniz kontrol)'); -- 44

-- ════════════════════════════════════════════════════════════════════
-- C-ek — Görev 1 incelemesinden devreden Minor: C13/C17 veli negatifleri
-- TAŞIYICI DEĞİLDİ. Hedef çocuk (c_target) imha edildiği için child_guardians
-- bağı da cascade ile gitti VE invoices.child_id zaten null'a set edildi —
-- yani RESTRICTIVE kapı hiç olmasaydı da C13/C17 sorgusu 0 dönerdi (veli
-- zaten hiçbir yoldan bağlı değil). İnceleyicinin önerdiği ucuz düzeltme:
-- veliyi kısıtlanmamış kontrol çocuğuna (c_control) da bağlayıp "veli
-- kısıtlanmamış kendi çocuğunun faturasını GÖRÜR" pozitifini eklemek — bu,
-- veli dalının eksik K4 pozitif eşidir ve genel okuma yolunun GERÇEKTEN
-- çalıştığını kanıtlayarak C13/C17'nin negatif sonucunun (kapı+cascade
-- birleşiminden geldiğini, "zaten hiç bağlı değildi"nden gelmediğini) dolaylı
-- olarak taşır.
-- ════════════════════════════════════════════════════════════════════

insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010104002','73101010-1010-1010-1010-101010103001','anne');

-- Y5-2: (45) "veli kısıtlanmamış kontrol çocuğunun faturasını görür" olumlusu
-- kalktı (invoices veli politikası düştü); bağ satırı sonraki bölümlerin
-- fikstürü olarak durur.

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 6 Görev 2 — talep akışı sertleştirme + genişletme (D2/D6/D7).
-- Bölüm F/G/H bu görevin eklediği kısımlardır (Görev 1'in A-E'sine EK).
-- Kaynak: G26 Bölüm 6 Görev 2 görev kartı (Opus) §3.5.
--
-- ⚠ `now()` TUZAĞI (bağlayıcı) — pgTAP tek transaction içinde koşar; `now()`
-- = `transaction_timestamp()` SABİTTİR ve `set_updated_at()` de `now()`
-- yazar; transaction içinde bir satırı UPDATE etmek `updated_at`'i İLERLETMEZ.
-- Negatif kurulumlarda ilgili satırın (children/guardians) `updated_at`'i
-- INSERT'te AÇIKÇA geçmişe (`now() - interval '2 hours'`) alınır +
-- `kvkk_requests.created_at` AÇIKÇA `now() - interval '1 hour'` alınır
-- (`updated_at < created_at` → kapı FIRES). Pozitif kanıt için AYNI satır
-- GERÇEKTEN UPDATE edilir (trigger `updated_at = now()` yazar, artık
-- `created_at`'ten BÜYÜK) VE AYNI talep (hâlâ `bekliyor`) TEKRAR çağrılır
-- (72_g26_saklama.sql R2/R3 kalıbı AYNEN).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- F. create_kvkk_request (Y5-2'de silindi; bölümden yalnız fikstür ve F0
-- sigortası kalır — aşağıdaki not) — D6 (kendi-veri talebi) + D7 (topic) + audit.
-- Guardian eeeeee73 (73101010-...-103001) C-ek'te c_control'a (104002)
-- bağlandı; burada AYRICA c_f_own'a (107001) bağlanır. c_f_unlinked
-- (107002) BİLEREK bağlanmaz (F6b "velisi olmayan çocuk" negatifi için).
-- ════════════════════════════════════════════════════════════════════

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('73101010-1010-1010-1010-101010107001','73101010-1010-1010-1010-101010101011','CF1','Own73','2021-01-01'),
  ('73101010-1010-1010-1010-101010107002','73101010-1010-1010-1010-101010101011','CF2','Unlinked73','2021-01-01');

insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010107001','73101010-1010-1010-1010-101010103001','anne');

select is(
  (select count(*)::int from children where organization_id='73101010-1010-1010-1010-101010101011'),
  3, 'sigorta (F0): F fikstur sonrasi org A73 children satir sayisi 3 (c_control + c_f_own + c_f_unlinked)'); -- 46

-- Y5-2: create_kvkk_request (velinin kendi talep RPC'si) düştü; onu sınayan
-- F1-F6b iddiaları (47-61) kalktı. F1, F3, F4a ve F4c'nin açtığı dört talep
-- sonraki sigortaların (63, G0, H19) fikstürüdür — aynı alanlarla postgres
-- rolünde doğrudan eklenir (status varsayılanı bekliyor).
insert into kvkk_requests (organization_id, guardian_id, child_id, request_type, topic) values
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001',null,'silme',null),
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001','73101010-1010-1010-1010-101010107001','silme',null),
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001',null,'duzeltme','saglik'),
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001','73101010-1010-1010-1010-101010107001','duzeltme',null);

-- F7 — topic CHECK'i DB seviyesinde de negatif test edilir (RPC DISI,
-- dogrudan insert, kapali kume disi deger).
select throws_ok(
  $$insert into kvkk_requests (organization_id, guardian_id, child_id, request_type, topic) values
    ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001',null,'silme','gecersiz_deger')$$,
  '23514', 'new row for relation "kvkk_requests" violates check constraint "kvkk_requests_topic_check"',
  'F7: topic CHECK DB seviyesinde de calisir (dogrudan insert, kapali kume disi deger -> 23514)'); -- 62

select is(
  (select count(*)::int from kvkk_requests where organization_id='73101010-1010-1010-1010-101010101011'),
  4, 'sigorta (F final): Bolum F sonrasi org A73 kvkk_requests satir sayisi 4 (F1+F3+F4a+F4c basarili, digerleri throws)'); -- 63

-- ════════════════════════════════════════════════════════════════════
-- G. resolve_kvkk_request — D2 duzeltme dogrulama kapisi + D6 kendi-veri
-- silme kolu + audit'ten serbest metin cikarma. Fikstur TEK blokta;
-- guardian eeeeee73 (103001) COCUK-BAZLI (child+child_guardians/child_
-- contacts) senaryolarda, YENI guardian g73-2 (103002, kullanicisiz —
-- resolve_kvkk_request'i STAFF cagirir, guardian'in oturum acmasi GEREKMEZ)
-- KENDI-VERI (guardians) senaryolarinda kullanilir.
-- ════════════════════════════════════════════════════════════════════

insert into guardians (id, organization_id, full_name, phone, updated_at) values
  ('73101010-1010-1010-1010-101010103002','73101010-1010-1010-1010-101010101011','Veli G73 Ek','+905000000075', now() - interval '2 hours');

insert into children (id, organization_id, first_name, last_name, birth_date, updated_at) values
  ('73101010-1010-1010-1010-101010108001','73101010-1010-1010-1010-101010101011','CG1','GateD8D9','2021-01-01', now() - interval '2 hours'),
  ('73101010-1010-1010-1010-101010108002','73101010-1010-1010-1010-101010101011','CG2','GateD12','2021-01-01', now() - interval '2 hours'),
  ('73101010-1010-1010-1010-101010108003','73101010-1010-1010-1010-101010101011','CG3','GateD15','2021-01-01', now());

insert into kvkk_requests (id, organization_id, guardian_id, child_id, request_type, topic, created_at) values
  ('73101010-1010-1010-1010-101010109001','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001','73101010-1010-1010-1010-101010108001','duzeltme','saglik', now() - interval '1 hour'),
  ('73101010-1010-1010-1010-101010109002','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103002',null,'duzeltme',null, now() - interval '1 hour'),
  ('73101010-1010-1010-1010-101010109003','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001','73101010-1010-1010-1010-101010108002','duzeltme',null, now() - interval '1 hour'),
  ('73101010-1010-1010-1010-101010109004','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103002',null,'silme',null, now() - interval '1 hour'),
  ('73101010-1010-1010-1010-101010109005','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103001','73101010-1010-1010-1010-101010108003','silme',null, now());

select is(
  (select count(*)::int from kvkk_requests where organization_id='73101010-1010-1010-1010-101010101011' and status='bekliyor'),
  9, 'sigorta (G0): G fikstur sonrasi org A73 icin TOPLAM 9 bekleyen talep (Bolum F''nin 4 basarili talebi + G''nin yeni 5 fikstur satiri)'); -- 64

-- G8 (negatif) — duzeltme+islendi, cocuk/veli/kisi HICBIRI guncellenmemis
-- -> duzeltme_yapilmamis.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109001','islendi','Kontrol edildi.')$$,
  'P0001', 'duzeltme_yapilmamis',
  'G8 (negatif): duzeltme+islendi, cocuk guncellenmemis -> duzeltme_yapilmamis'); -- 65
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109001'),
  'bekliyor', 'G8 sonrasi: talep hala bekliyor (yazma olmadi)'); -- 66

update children set first_name = 'CG1x' where id = '73101010-1010-1010-1010-101010108001';

-- G9 (K4 pozitif esi) — AYNI talep, cocuk GERCEKTEN guncellendi -> lives_ok.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109001','islendi','Kontrol edildi, guncellendi.')$$,
  'G9 (K4 pozitif esi): AYNI talep, cocuk GERCEKTEN guncellendi -> lives_ok'); -- 67
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109001'),
  'islendi', 'G9 sonrasi: talep durumu islendi oldu'); -- 68

-- G10 (negatif) — duzeltme+islendi, KENDI-VERI talebi, veli GUNCELLENMEMIS
-- -> duzeltme_yapilmamis.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109002','islendi','Kontrol edildi.')$$,
  'P0001', 'duzeltme_yapilmamis',
  'G10 (negatif): duzeltme+islendi, kendi-veri talebi, veli guncellenmemis -> duzeltme_yapilmamis'); -- 69
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109002'),
  'bekliyor', 'G10 sonrasi: talep hala bekliyor (yazma olmadi)'); -- 70

update guardians set full_name = 'Veli G73 Ek Guncellendi' where id = '73101010-1010-1010-1010-101010103002';

-- G11 (K4 pozitif esi) — AYNI talep, veli GERCEKTEN guncellendi -> lives_ok.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109002','islendi','Kontrol edildi, guncellendi.')$$,
  'G11 (K4 pozitif esi): AYNI talep, veli GERCEKTEN guncellendi -> lives_ok'); -- 71
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109002'),
  'islendi', 'G11 sonrasi: talep durumu islendi oldu'); -- 72

-- G12 — duzeltme + reddedildi -> lives_ok (kapi YALNIZ islendi dalinda,
-- cocuk (c_f GateD12) BILEREK GUNCELLENMEMIS -- gate hic tetiklenmedigini
-- kanitlar).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109003','reddedildi','Talep uygun degil.')$$,
  'G12: duzeltme + reddedildi -> lives_ok (kapi yalniz islendi dalinda, cocuk guncellenmemis olsa bile)'); -- 73
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109003'),
  'reddedildi', 'G12 sonrasi: talep durumu reddedildi oldu'); -- 74

-- G13 (negatif) — silme+islendi, KENDI-VERI talebi, veli.deleted_at NULL
-- -> veli_silinmemis.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109004','islendi','Kontrol edildi.')$$,
  'P0001', 'veli_silinmemis',
  'G13 (negatif): silme+islendi, kendi-veri talebi, veli.deleted_at NULL -> veli_silinmemis'); -- 75
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109004'),
  'bekliyor', 'G13 sonrasi: talep hala bekliyor (yazma olmadi)'); -- 76

update guardians set deleted_at = now() where id = '73101010-1010-1010-1010-101010103002';

-- G14 (K4 pozitif esi) — AYNI talep, veli.deleted_at DOLU -> lives_ok.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109004','islendi','Kontrol edildi, veli kaydi silindi.')$$,
  'G14 (K4 pozitif esi): AYNI talep, veli.deleted_at DOLU -> lives_ok'); -- 77
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109004'),
  'islendi', 'G14 sonrasi: talep durumu islendi oldu'); -- 78

-- G15 (regresyon korumasi) — silme+islendi, COCUK talebi, cocuk SILINMEMIS
-- -> cocuk_silinmemis (Görev 1'in mevcut davranisi DEGISMEDI).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010109005','islendi','Kontrol edildi.')$$,
  'P0001', 'cocuk_silinmemis',
  'G15 (regresyon korumasi): silme+islendi, cocuk talebi, cocuk SILINMEMIS -> cocuk_silinmemis'); -- 79
reset role;
select is(
  (select status from kvkk_requests where id='73101010-1010-1010-1010-101010109005'),
  'bekliyor', 'G15 sonrasi: talep hala bekliyor (yazma olmadi)'); -- 80

-- G16 — audit diff'inde resolution_note (serbest metin) YOK, topic VAR.
-- G9'un basariyla islendi'ye cektigi talep (109001, topic='saglik') uzerinden.
select ok(
  exists (
    select 1 from audit_log
    where organization_id = '73101010-1010-1010-1010-101010101011'
      and action = 'kvkk_request.resolved'
      and entity_type = 'kvkk_request'
      and entity_id = '73101010-1010-1010-1010-101010109001'
  ),
  'G16a: audit_log satiri action=kvkk_request.resolved + entity_type=kvkk_request + entity_id=talebin id''si ILE eslesir'); -- 81
select is(
  (select diff->>'topic' from audit_log
    where entity_id='73101010-1010-1010-1010-101010109001' and action='kvkk_request.resolved'),
  'saglik', 'G16b: diff->>topic DOGRU (talebin kendi topic''i, saglik)'); -- 82
select is(
  (select (diff ? 'resolution_note') from audit_log
    where entity_id='73101010-1010-1010-1010-101010109001' and action='kvkk_request.resolved'),
  false, 'G16c: diff icinde resolution_note (serbest metin) YOK'); -- 83

-- ════════════════════════════════════════════════════════════════════
-- H. ACL + sigortalar.
-- ════════════════════════════════════════════════════════════════════

-- Y5-2: create_kvkk_request ACL ve tek-imza iddiaları (84-86) işlevle
-- birlikte kalktı.

-- H19 — Bölüm F ve G sonrasında org-kapsamlı kvkk_requests satır-sayısı
-- sigortaları (K4 kapanışı — resolve satırı SİLMEZ, yalnız status değiştirir).
select is(
  (select count(*)::int from kvkk_requests where organization_id='73101010-1010-1010-1010-101010101011'),
  9, 'H19a: sigorta (final) - Bolum F+G sonrasi org A73 kvkk_requests satir sayisi 9'); -- 87
select is(
  (select count(*)::int from kvkk_requests where organization_id='73101010-1010-1010-1010-101010101011' and status='islendi'),
  3, 'H19b: sigorta (final) - islendi durumundaki talep sayisi 3 (109001+109002+109004)'); -- 88
select is(
  (select count(*)::int from kvkk_requests where organization_id='73101010-1010-1010-1010-101010101011' and status='reddedildi'),
  1, 'H19c: sigorta (final) - reddedildi durumundaki talep sayisi 1 (109003)'); -- 89
select is(
  (select count(*)::int from kvkk_requests where organization_id='73101010-1010-1010-1010-101010101011' and status='bekliyor'),
  5, 'H19d: sigorta (final) - bekliyor durumundaki talep sayisi 5 (F''nin 4 basarili talebi + 109005)'); -- 90

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 6 Görev 3 — dışa aktarma audit'i (D3/D4). Kaynak: G26 Bölüm 6
-- Görev 3 görev kartı (Opus) §3.3. Fikstür: mevcut Bölüm F guardian eeeeee73
-- (103001, org A73) + c_f_own (107001, guardian'a BAĞLI) + c_f_unlinked
-- (107002, guardian'a BAĞLI DEĞİL) TEKRAR KULLANILIR (F6a/F6b İLE AYNI
-- kimlik/velilik-bağı kapı senaryoları). Çapraz-org testi (I7) için TEK yeni
-- fikstür satırı: org B73'e ait bir çocuk (B73'ün daha önce hiç çocuğu yoktu).
-- ════════════════════════════════════════════════════════════════════

-- I. log_data_export — dışa aktarma audit'i (D3).

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('73101010-1010-1010-1010-101010111001','73101010-1010-1010-1010-101010101012','ChildB','Org73','2021-01-01');

-- Y5-2: log_data_export veli zinciri düştü; veli olumluları ve audit
-- satırları (I1, I2, I3, I3b — 91-94) kalktı. Olumsuzlar (I4-I7) durur.

-- I4 (negatif) — baska org'un velisi: dddddd73 (B73 owner, A73'te guardian
-- DEGIL, F6a ILE AYNI kimlik kapisi senaryosu) A73 icin cagirir -> yetkisiz.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_data_export('73101010-1010-1010-1010-101010101011',null)$$,
  'P0001', 'yetkisiz',
  'I4 (negatif): baska orgun velisi (B73 owner, A73de guardian degil) -> yetkisiz'); -- 95
reset role;

-- Y5-4b: I5 (96) veli iddiası silindi.

-- I6 (negatif) — personel (owner aaaaaa73, guardians satiri YOK) cagirirsa
-- -> yetkisiz (kimlik kapisi).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_data_export('73101010-1010-1010-1010-101010101011',null)$$,
  'P0001', 'yetkisiz',
  'I6 (negatif): personel (owner, guardians satiri yok) log_data_export cagirirsa -> yetkisiz'); -- 97
reset role;

-- Y5-4b: I7 (98) veli iddiası silindi (org-korelasyon kapısının owner eşi L3).

-- I8 — ACL: anon calistiramaz (negatif) + authenticated calistirabilir
-- (K4 pozitif esi).
select is(
  has_function_privilege('anon','public.log_data_export(uuid,uuid)','execute'),
  false, 'I8a (negatif): anon log_data_export calistiramaz'); -- 99
select is(
  has_function_privilege('authenticated','public.log_data_export(uuid,uuid)','execute'),
  true, 'I8b (K4 pozitif esi): authenticated log_data_export calistirabilir'); -- 100

-- I9 — grup sonrasi audit_log satir-sayisi sigortasi (org kapsamli): Y5-2
-- sonrası Bölüm I'da başarılı çağrı yok (I4-I7 hepsi throws, hicbiri audit_
-- log'a YAZMADI) — beklenen 2'den 0'a indi (I1+I3 kalktı).
select is(
  (select count(*)::int from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011' and action='data.exported'),
  0, 'I9: sigorta (final) - Bolum I sonrasi org A73 data.exported satir sayisi 0 (I4-I7 throws)'); -- 101

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 6 Görev 5 — personel kendi-verisi (D5): staff_members/
-- staff_leaves DAR EK SELECT dalı (20260821130000_g26_haklar_personel.sql).
-- Kaynak: G26 Bölüm 6 Görev 5 görev kartı (Opus) §3.6. Keşif-teyidi bulgusu:
-- accounting rolü kendi staff_members/staff_leaves satırını GÖREMİYORDU
-- (mevcut policy'ler yalnız owner/admin/teacher'a açık).
--
-- Fikstür: org A73'te YENİ bir teacher üyesi (ffffff73 — regresyon pozitifi
-- için, mevcut org A73 üyeleri arasında teacher YOKTU) + mevcut accounting
-- üyesi (cccccc73) bir staff_members satırına (sJ_own) `user_id` köprüsüyle
-- bağlanır + 1 staff_leaves satırı (lJ_own, requested_by=cccccc73). AYRICA
-- org A73'te BAŞKA bir personelin (hesapsız — user_id NULL) staff_members
-- (sJ_other) + staff_leaves (lJ_other) satırı — accounting'in bunu
-- GÖREMEDİĞİNİN negatif kanıtı. UUID öneki: 73101010-…-113xxx (staff_
-- members) / …-114xxx (staff_leaves) — dosyanın önceki bölümlerinde
-- kullanılan aralıklarla (…104xxx-…111xxx) ÇAKIŞMAZ.
--
-- Y5-3b: iki "kendi" politikası ve staff_members.user_id DÜŞTÜ. sJ_own artık
-- hiçbir hesaba bağlı değildir (adı tarihçe için kalır); J1 ve J3 "GÖREMEZ"
-- iddiasına çevrildi, öbür iddialar aynen durur.
--
-- Y5-4b: teacher ffffff73 kullanıcısı ve üyeliği ile accounting / veli
-- iddiaları (J1–J5, J8) silindi; cccccc73 hesabı üyeliksiz kalır (lJ_own
-- requested_by).
-- ════════════════════════════════════════════════════════════════════

-- J0. Fikstür.

insert into staff_members (id, organization_id, name, role, default_shift) values
  ('73101010-1010-1010-1010-101010113001','73101010-1010-1010-1010-101010101011','Muhasebeci Kendi Kaydi','idari','tam-gun'),
  ('73101010-1010-1010-1010-101010113002','73101010-1010-1010-1010-101010101011','Baska Personel','ogretmen','tam-gun');

insert into staff_leaves (id, organization_id, staff_id, type, start_date, end_date, status, requested_by) values
  ('73101010-1010-1010-1010-101010114001','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010113001','yillik','2026-09-01','2026-09-03','pending','cccccc73-0000-0000-0000-000000000001'),
  ('73101010-1010-1010-1010-101010114002','73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010113002','yillik','2026-09-05','2026-09-07','pending','aaaaaa73-0000-0000-0000-000000000001');

select is(
  (select count(*)::int from staff_members where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (J0): fikstur sonrasi org A73 staff_members satir sayisi 2'); -- 102
select is(
  (select count(*)::int from staff_leaves where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'sigorta (J0): fikstur sonrasi org A73 staff_leaves satir sayisi 2'); -- 103

-- Y5-4b: J1–J4 (104–107) accounting ve J5 (108) veli iddiaları silindi.

-- J6 (çapraz-org negatif) — B73 kullanıcısı (dddddd73) A73'ün staff_members
-- satırını GÖREMEZ.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from staff_members where id='73101010-1010-1010-1010-101010113001'),
  0, 'J6 (capraz-org negatif): B73 kullanicisi A73un staff_members satirini GOREMEZ'); -- 109
reset role;

-- J7 (regresyon pozitif) — owner org'un TÜM staff_members satırlarını
-- GÖRMEYE DEVAM EDER (yeni policy mevcut erişimi daraltmadı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from staff_members where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'J7 (regresyon pozitif): owner orgun TUM staff_members satirlarini GORMEYE DEVAM EDER'); -- 110
reset role;

-- J7b (regresyon pozitif) — admin de AYNI şekilde org-geneli görmeye devam
-- eder (staff_members_admin_select'in owner/admin dalının İKİSİ de test edilir).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from staff_members where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'J7b (regresyon pozitif): admin orgun TUM staff_members satirlarini GORMEYE DEVAM EDER'); -- 111
reset role;

-- Y5-4b: J8 (112) teacher iddiası silindi.

-- J9 — grup sonrası org-kapsamlı satır-sayısı sigortaları (K4 kapanışı).
select is(
  (select count(*)::int from staff_members where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'J9a: sigorta (final) - Bolum J sonrasi org A73 staff_members satir sayisi HALA 2'); -- 113
select is(
  (select count(*)::int from staff_leaves where organization_id='73101010-1010-1010-1010-101010101011'),
  2, 'J9b: sigorta (final) - Bolum J sonrasi org A73 staff_leaves satir sayisi HALA 2'); -- 114

-- ════════════════════════════════════════════════════════════════════
-- L. Y4-1 — log_data_export yönetici dalı (`org.privacy` + p_child_id dolu).
-- Fikstür yeniden kullanılır: owner aaaaaa73 (org.privacy) (Y5-4b: teacher
-- ffffff73 kalktı), c_f_unlinked 107002 (A73, velisi yok — yönetici dalı velilik
-- bağı aramaz), B73 çocuğu 111001 (çapraz-org hedefi, Bölüm I).
-- ════════════════════════════════════════════════════════════════════

-- L1 (K4 pozitif) — owner kendi okulunun çocuğu için -> lives_ok.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.log_data_export('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010107002')$$,
  'L1 (K4 pozitif): owner kendi okulunun cocugu icin log_data_export -> lives_ok (yonetici dali)'); -- 115
reset role;

-- L2 — audit satiri: entity_type=child, entity_id=cocuk, kapsam=yonetici_cocuk_paketi, actor_id=owner.
select ok(
  exists (
    select 1 from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011'
      and action='data.exported'
      and entity_type='child'
      and entity_id='73101010-1010-1010-1010-101010107002'
      and diff = jsonb_build_object('kapsam','yonetici_cocuk_paketi')
      and actor_id='aaaaaa73-0000-0000-0000-000000000001'
  ),
  'L2: audit_log satiri entity_type=child + entity_id=cocuk + diff={kapsam: yonetici_cocuk_paketi} + actor_id=owner ILE eslesir'); -- 116

-- L3 (negatif) — owner, p_organization_id=A73 ama p_child_id B73'un cocugu -> yetkisiz.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_data_export('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010111001')$$,
  'P0001', 'yetkisiz',
  'L3 (negatif): owner baska okulun cocugu icin log_data_export -> yetkisiz'); -- 117
reset role;

-- Y5-4b: L4 (118) öğretmen iddiası silindi.

-- L5 — sigorta: org A73 data.exported satir sayisi 1 (L1; L3 throws).
-- Y5-2: I1 + I3 kalktığı için beklenen 3'ten 1'e indi.
select is(
  (select count(*)::int from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011' and action='data.exported'),
  1, 'L5: sigorta (final) - Bolum L sonrasi org A73 data.exported satir sayisi 1 (L1)'); -- 119

-- ════════════════════════════════════════════════════════════════════
-- M. Y4-3 F6 — record_kvkk_request (yönetici, velinin KVKK talebini kaydeder;
-- `org.privacy`). Kapılar: rol → yetkisiz; veli bu okulda + silinmemiş değilse
-- bulunamadi; p_child doluysa bu okulda + silinmemiş + o veliye bağlı değilse
-- gecersiz_girdi; tür / konu / not → gecersiz_girdi; aynı veli + çocuk + tür
-- için bekleyen talep → zaten_var. Audit kvkk_request.created, diff =
-- {request_type, topic, child_id, kayit: 'yonetici'}.
-- Ek fikstür: kullanıcısız veli M (A73, 103003) c_control'a (104002) bağlanır;
-- B73'ün kullanıcısız velisi (103004) çapraz-okul hedefidir. c_f_unlinked
-- (107002) veli M'ye bağlı DEĞİLDİR. owner aaaaaa73 ve admin bbbbbb73 yeniden
-- kullanılır (Y5-4b: teacher ffffff73 ve M5 kalktı).
-- ════════════════════════════════════════════════════════════════════
insert into guardians (id, organization_id, full_name, phone) values
  ('73101010-1010-1010-1010-101010103003','73101010-1010-1010-1010-101010101011','Veli M73','+905000000076'),
  ('73101010-1010-1010-1010-101010103004','73101010-1010-1010-1010-101010101012','Veli B73','+905000000077');

insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010104002','73101010-1010-1010-1010-101010103003','baba');

-- M1 (K4 pozitif) — owner, veli M + c_control için silme talebi kaydeder.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select set_config('pgtap.m1_talep', public.record_kvkk_request(
      '73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103003',
      '73101010-1010-1010-1010-101010104002','silme','Kagit dilekce ile geldi.','kimlik')::text, false)$$,
  'M1 (K4 pozitif): owner veli adina silme talebi kaydeder -> lives_ok'); -- 120
reset role;

-- M2 — satır: bekliyor, veli M, c_control, silme, kimlik.
select results_eq(
  format($$select status, guardian_id, child_id, request_type, topic from kvkk_requests where id = %L$$,
    nullif(current_setting('pgtap.m1_talep', true), '')),
  $$values ('bekliyor'::text, '73101010-1010-1010-1010-101010103003'::uuid, '73101010-1010-1010-1010-101010104002'::uuid, 'silme'::text, 'kimlik'::text)$$,
  'M2: kaydedilen talep bekliyor + dogru veli/cocuk/tur/konu'); -- 121

-- M3 — audit: kvkk_request.created, actor owner, diff kayit=yonetici (not SIZMAZ).
select ok(
  exists (
    select 1 from audit_log
    where organization_id='73101010-1010-1010-1010-101010101011'
      and action='kvkk_request.created'
      and entity_type='kvkk_request'
      and entity_id=nullif(current_setting('pgtap.m1_talep', true), '')::uuid
      and actor_id='aaaaaa73-0000-0000-0000-000000000001'
      and diff = jsonb_build_object('request_type','silme','topic','kimlik',
                                    'child_id','73101010-1010-1010-1010-101010104002','kayit','yonetici')
  ),
  'M3: audit kvkk_request.created + diff {request_type, topic, child_id, kayit: yonetici} + actor owner'); -- 122

-- M4 (K4 pozitif) — admin, veli M için kendi-veri (p_child null) düzeltme talebi kaydeder.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb73-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.record_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103003',
      null,'duzeltme',null,null)$$,
  'M4 (K4 pozitif): admin veli adina duzeltme talebi kaydeder -> lives_ok'); -- 123
reset role;

-- Y5-4b: M5 (124) öğretmen iddiası silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa73-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- M6 (negatif) — başka okulun velisi (B73, 103004) -> bulunamadi.
select throws_ok(
  $$select public.record_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103004',
      null,'silme',null,null)$$,
  'P0001', 'bulunamadi',
  'M6 (negatif): baska okulun velisi -> bulunamadi'); -- 125

-- M7 (negatif) — veli M'ye bağlı olmayan çocuk (c_f_unlinked 107002) -> gecersiz_girdi.
select throws_ok(
  $$select public.record_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103003',
      '73101010-1010-1010-1010-101010107002','silme',null,null)$$,
  'P0001', 'gecersiz_girdi',
  'M7 (negatif): veliye bagli olmayan cocuk -> gecersiz_girdi'); -- 126

-- M8 (negatif) — M1 ile aynı veli + çocuk + tür hâlâ bekliyor -> zaten_var.
select throws_ok(
  $$select public.record_kvkk_request('73101010-1010-1010-1010-101010101011','73101010-1010-1010-1010-101010103003',
      '73101010-1010-1010-1010-101010104002','silme',null,null)$$,
  'P0001', 'zaten_var',
  'M8 (negatif): ayni veli + cocuk + tur icin bekleyen talep -> zaten_var'); -- 127
reset role;

-- M9 — ACL: anon calistiramaz (negatif) + authenticated calistirabilir (K4 pozitif esi).
-- to_regprocedure: islev yokken NULL doner (sorgu cokmez, iddia kirmizi kalir).
select is(
  coalesce(has_function_privilege('anon', to_regprocedure('public.record_kvkk_request(uuid,uuid,uuid,text,text,text)'), 'execute'), true),
  false, 'M9 (negatif): anon record_kvkk_request calistiramaz'); -- 128
select is(
  coalesce(has_function_privilege('authenticated', to_regprocedure('public.record_kvkk_request(uuid,uuid,uuid,text,text,text)'), 'execute'), false),
  true, 'M9b (K4 pozitif esi): authenticated record_kvkk_request calistirabilir'); -- 129

-- M10 — sigorta: veli M için tam 2 talep (M1 + M4; M5-M8 throws).
select is(
  (select count(*)::int from kvkk_requests where guardian_id='73101010-1010-1010-1010-101010103003'),
  2, 'M10: sigorta (final) - Bolum M sonrasi veli M talep sayisi 2 (M1+M4)'); -- 130

select * from finish();
rollback;
