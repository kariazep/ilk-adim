-- Dalga 1 (veli portalı) Görev 1 — şema izolasyon testleri. Bugün kalan:
-- kvkk_requests (yapı + check kısıtları + personel izolasyonu) ve
-- resolve_kvkk_request. invitations.guardian_id iddiası tabloyla (Y5-1), veli-
-- okuma RLS (aidat/rıza) iddiaları veli politikalarıyla (Y5-2) kalktı; veli
-- portalı da kalktı. Kaynak: task-1-brief.md Adım 2 (assert listesi
-- AYNEN), iskelet: supabase/tests/database/26_ai_daily_limit.sql (Y2-2'de silindi) +
-- 09_children.sql (rol/JWT geçiş kalıbı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(8); -- Y5-4b: 15→8 — veli olumsuzları (8)(10)(12)(14)(16), sağlamlaştırma (31) ve teacher (29) iddiaları ile iki rol dışı üyelik kalktı; kvkk_requests iddiaları durur · Y4-10: 57→31 — set_own_consent düştü, onu sınayan bölümün 26 iddiası kalktı · Y5-1: 31→24 — invitations.guardian_id yapı iddiası (1), create_parent_invitation (19–22) ve accept_invitation (23–24) iddiaları kalktı (tablo ve işlevler düştü) · Y5-2: 24→15 — veli olumlu RLS iddiaları (7)(9)(11)(13)(15) ve create_kvkk_request (25–28) kalktı (veli politikaları ve işlev düştü)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A (ana test org'u): owner (staff), guardian (çocuk A1'e bağlı),
--   guardian-other (çocuk A2'ye bağlı; iki kvkk_requests talebinin sahibi).
-- Org B (çapraz-kiracı negatif-izolasyon): admin (staff), guardian-b
--   (çocuk B1'e bağlı). Y5-4b: veli hesabı (…003) ve teacher hesabı (…006)
--   üyelikleriyle birlikte kalktı.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','61111111-0000-0000-0000-000000000001','authenticated','authenticated','owner-a@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','61111111-0000-0000-0000-000000000002','authenticated','authenticated','admin-b@test.local', now());

insert into organizations (id, name, slug) values
  ('77777777-7777-7777-7777-777777777771','Okul A','okul-a-veli-test'),
  ('77777777-7777-7777-7777-777777777772','Okul B','okul-b-veli-test');

insert into organization_members (organization_id, user_id, role) values
  ('77777777-7777-7777-7777-777777777771','61111111-0000-0000-0000-000000000001','owner'),
  ('77777777-7777-7777-7777-777777777772','61111111-0000-0000-0000-000000000002','admin');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('c1111111-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777771','A1','CocukA','2022-01-01'),
  ('c1111111-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777771','A2','CocukA','2022-02-02'),
  ('c1111111-0000-0000-0000-000000000003','77777777-7777-7777-7777-777777777772','B1','CocukB','2022-03-03');

insert into guardians (id, organization_id, full_name, phone) values
  ('d1111111-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777771','Veli A','0555 111 11 11'),
  ('d1111111-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777771','Veli A-Diger','0555 111 11 12'),
  ('d1111111-0000-0000-0000-000000000003','77777777-7777-7777-7777-777777777772','Veli B','0555 222 22 22');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('77777777-7777-7777-7777-777777777771','c1111111-0000-0000-0000-000000000001','d1111111-0000-0000-0000-000000000001','anne',true),
  ('77777777-7777-7777-7777-777777777771','c1111111-0000-0000-0000-000000000002','d1111111-0000-0000-0000-000000000002','anne',true),
  ('77777777-7777-7777-7777-777777777772','c1111111-0000-0000-0000-000000000003','d1111111-0000-0000-0000-000000000003','anne',true);

insert into invoices (id, organization_id, child_id, due_date, amount) values
  ('e1111111-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777771','c1111111-0000-0000-0000-000000000001','2026-09-01',5000),
  ('e1111111-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777771','c1111111-0000-0000-0000-000000000002','2026-09-01',5000),
  ('e1111111-0000-0000-0000-000000000003','77777777-7777-7777-7777-777777777772','c1111111-0000-0000-0000-000000000003','2026-09-01',5000);

insert into payments (organization_id, invoice_id, amount, paid_at, received_by) values
  ('77777777-7777-7777-7777-777777777771','e1111111-0000-0000-0000-000000000001',5000,'2026-09-01','61111111-0000-0000-0000-000000000001'),
  ('77777777-7777-7777-7777-777777777771','e1111111-0000-0000-0000-000000000002',5000,'2026-09-01','61111111-0000-0000-0000-000000000001'),
  ('77777777-7777-7777-7777-777777777772','e1111111-0000-0000-0000-000000000003',5000,'2026-09-01','61111111-0000-0000-0000-000000000002');

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted) values
  ('77777777-7777-7777-7777-777777777771','child','c1111111-0000-0000-0000-000000000001','photo','v1.0',true),
  ('77777777-7777-7777-7777-777777777771','child','c1111111-0000-0000-0000-000000000002','photo','v1.0',true),
  ('77777777-7777-7777-7777-777777777771','guardian','d1111111-0000-0000-0000-000000000001','kvkk_aydinlatma','v1.0',true),
  ('77777777-7777-7777-7777-777777777771','guardian','d1111111-0000-0000-0000-000000000002','kvkk_aydinlatma','v1.0',true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (Görev 2 eki) — ek kullanıcı/veli. Aşağıdaki iki auth kullanıcısı
-- ve guardian-new, silinmiş davet işlevlerinin (create_parent_invitation,
-- accept_invitation — Y5-1'de kalktı) mutlu yolu ve hesap çakışması
-- senaryosu içindi; satırlar fikstürde durur, bugün hiçbir iddia onları
-- kullanmaz.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','61111111-0000-0000-0000-000000000004','authenticated','authenticated','veli-yeni@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','61111111-0000-0000-0000-000000000005','authenticated','authenticated','veli-cakisma@test.local', now());

insert into guardians (id, organization_id, full_name, phone, email) values
  ('d1111111-0000-0000-0000-000000000004','77777777-7777-7777-7777-777777777771','Veli Yeni','0555 444 44 44','veli-yeni@test.local');

-- Y5-1: "başka hesaba bağlı guardian" çakışmasının manuel davet satırı ve
-- (1) invitations.guardian_id yapı iddiası invitations tablosuyla kalktı.


-- ════════════════════════════════════════════════════════════════════
-- (2) Yapı: kvkk_requests tablosu + check kısıtları (geçersiz değer reddi).
-- ════════════════════════════════════════════════════════════════════
select has_table('public','kvkk_requests','kvkk_requests tablosu var');                                           -- 2

select throws_ok(
  $$insert into kvkk_requests (organization_id, guardian_id, child_id, request_type)
    values ('77777777-7777-7777-7777-777777777771','d1111111-0000-0000-0000-000000000001',
            'c1111111-0000-0000-0000-000000000001','gecersiz-tur')$$,
  '23514', null,
  'check: gecersiz request_type reddedilir');                                                                     -- 3

select throws_ok(
  $$insert into kvkk_requests (organization_id, guardian_id, child_id, request_type, status)
    values ('77777777-7777-7777-7777-777777777771','d1111111-0000-0000-0000-000000000001',
            'c1111111-0000-0000-0000-000000000001','silme','gecersiz-durum')$$,
  '23514', null,
  'check: gecersiz status reddedilir');                                                                           -- 4

-- İki geçerli talep tohumlanır (postgres/superuser — RLS'yi Görev 1 kapsamı
-- dışı tutar; veli-insert reddi aşağıda ayrı test edilir): biri guardian A'ya,
-- biri AYNI org'daki guardian-other'a ait (aynı-org-farklı-veli izolasyonu
-- için gerekli).
select lives_ok(
  $$insert into kvkk_requests (id, organization_id, guardian_id, child_id, request_type)
    values ('f1111111-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777771',
            'd1111111-0000-0000-0000-000000000001','c1111111-0000-0000-0000-000000000001','silme')$$,
  'kurulum: org A kvkk_requests talebi (guardian A) tohumlandı');                                                 -- 5
-- G26 Bölüm 6 Görev 2'nin `duzeltme_yapilmamis` kapısı gereği (cerrahi
-- düzeltme — task-2-report.md'de gerekçelendirilir): aşağıdaki "(10)"
-- bloğu bu talebi `resolve_kvkk_request` ile `islendi`ye çeker; yeni kapı
-- ilgili çocuğun (A2/c...002) `updated_at`'inin talebin `created_at`'inden
-- BÜYÜK olmasını arar. pgTAP tek transaction içinde `now()` SABİT
-- olduğundan (transaction_timestamp()) DEFAULT `created_at` ile çocuğun
-- DEFAULT `updated_at`'i AYNI değeri taşırdı (`>` hiç sağlanmazdı); bu
-- yüzden `created_at` burada AÇIKÇA geçmişe (`now() - interval '1 hour'`)
-- alınır — çocuk AYRICA güncellenmesine GEREK KALMAZ, DEFAULT `updated_at`
-- (=now()) zaten bu geçmiş tarihten BÜYÜKTÜR.
select lives_ok(
  $$insert into kvkk_requests (id, organization_id, guardian_id, child_id, request_type, created_at)
    values ('f1111111-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777771',
            'd1111111-0000-0000-0000-000000000002','c1111111-0000-0000-0000-000000000002','duzeltme', now() - interval '1 hour')$$,
  'kurulum: org A kvkk_requests talebi (guardian-other) tohumlandı');                                             -- 6

-- ════════════════════════════════════════════════════════════════════
-- (3)-(6) Veli iddiaları: olumlular (7)(9)(11)(13)(15) Y5-2'de; olumsuzlar
-- (8)(10)(12)(14) ve doğrudan insert reddi (16) — test içi kvkk_requests
-- insert grant'ı ile birlikte — Y5-4b'de veli üyeliğiyle kalktı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- Personel: owner (org A) org'undaki İKİ talebi de görür (staff politikası
-- veli-bazlı değil org+rol-bazlı); admin (org B) org-A taleplerini HİÇ
-- GÖRMEZ (7 — çapraz-kiracı izolasyon).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"61111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from kvkk_requests$$,
  array[2], 'RLS: org-A owner''ı org''undaki İKİ kvkk_requests talebini de görür (staff politikası)');            -- 17

select set_config('request.jwt.claims','{"sub":"61111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from kvkk_requests$$,
  array[0], 'RLS: org-B admin''i org-A''nın kvkk_requests taleplerini GÖRMEZ (çapraz-kiracı izolasyon)');         -- 18

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Görev 2 — RPC testleri: create_kvkk_request / resolve_kvkk_request.
-- Y5-1: create_parent_invitation (19–22) ve accept_invitation (23–24)
-- iddiaları işlevlerle birlikte kalktı; numaralar yeniden yazılmaz.
-- ════════════════════════════════════════════════════════════════════

-- Y5-2: create_kvkk_request (25)-(28) işlevle birlikte kalktı. Y5-4b: veli
-- hesabının org-B guardian fikstürü (d...005) ve (9) "teacher
-- resolve_kvkk_request → yetkisiz" (29) iddiası teacher üyeliğiyle kalktı.

set local role authenticated;

-- (10) owner talebi işler (kurulum, plan slotu tüketmez), sonra AYNI
-- talebi tekrar işlemeye çalışınca → gecersiz_girdi (artık 'bekliyor' değil).
select set_config('request.jwt.claims','{"sub":"61111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.resolve_kvkk_request('77777777-7777-7777-7777-777777777771','f1111111-0000-0000-0000-000000000002','islendi','onaylandi');
select throws_ok(
  $$select public.resolve_kvkk_request('77777777-7777-7777-7777-777777777771','f1111111-0000-0000-0000-000000000002','islendi','tekrar')$$,
  'P0001', 'gecersiz_girdi',
  'resolve_kvkk_request: zaten islendi durumundaki talep tekrar işlenemez');                                       -- 30

reset role;

-- KONTROLÖR EKİ (31) "soft-delete edilen guardian'ın çocuk-faturası görünmez"
-- veli iddiası Y5-4b'de veli üyeliğiyle birlikte kalktı (numara boş kalır).

select * from finish();
rollback;
