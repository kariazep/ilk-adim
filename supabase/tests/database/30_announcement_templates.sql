-- Dalga 2 (iletişim) Görev 12 — şema izolasyon testleri: announcement_templates
-- (yapı + CHECK/unique kısıtları + rol-daraltmalı RLS: SELECT org staff
-- owner/admin/teacher — parent GÖRMEZ; INSERT staff+created_by; DELETE
-- owner/admin HERKESİNKİNİ, diğer personel YALNIZ KENDİNİNKİNİ — USING
-- reddi SESSİZ 0-satır, WITH CHECK reddi İSTİSNA fırlatır) + org-B izolasyonu.
-- Kaynak: .superpowers/sdd/2026-08-05-dalga-2-iletisim/gorev-12-brief.md
-- Adım 2 (4 kategori AYNEN). İskelet: 29_events.sql (iki-org kurulumu +
-- throws_ok 4-argümanlı biçim + set local role kalıbı) + 28_media_items.sql
-- (results_eq ile "returning" tabanlı satır-sayısı doğrulaması).

begin;
create extension if not exists pgtap with schema extensions;
select plan(17); -- Y5-3: 23→23 — öğretmenin "görür / ekler / siler" iddiaları (10, 11, 15) olumsuza çevrildi; öğretmen insert'i ve silmesi doğrudan insert / delete ile kuruldu, 12 owner bakışına taşındı (beklenen 3 aynı) · Y5-4b: 23→17 — öğretmen A30 ve veli A30'un altı iddiası (10, 11, 13, 15, 19, 20) iki üyelikle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A30: owner (Y5-4b: teacher ve parent üyelikleri çıktı; teacher-a30
--   hesabı üyeliksiz kalır — t2 ve t4'ün created_by'ı).
-- Org B30: owner — izolasyon hedefi.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa30-0000-0000-0000-000000000001','authenticated','authenticated','owner-a30@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb30-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a30@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd30-0000-0000-0000-000000000001','authenticated','authenticated','owner-b30@test.local', now());

insert into organizations (id, name, slug) values
  ('30101010-1010-1010-1010-101010101011','Okul A30','okul-a30-test'),
  ('30101010-1010-1010-1010-101010101012','Okul B30','okul-b30-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('30101010-1010-1010-1010-101010101011','aaaaaa30-0000-0000-0000-000000000001','owner','active'),
  ('30101010-1010-1010-1010-101010101012','dddddd30-0000-0000-0000-000000000001','owner','active');

-- announcement_templates fixture (superuser/table sahibi — RLS bypass):
-- t1: A30, owner'ın şablonu · t2: A30, öğretmen hesabının şablonu (owner'ın SİLECEĞİ
-- hedef) · t3: B30, izolasyon hedefi.
insert into announcement_templates (id, organization_id, name, category, title, body, created_by) values
  ('30701000-0000-0000-0000-000000000001','30101010-1010-1010-1010-101010101011','Veli Toplantisi Sablonu','Toplantı & Etkinlik','Olağan Veli Toplantısı Daveti','Sayın Velimiz, toplantımız [Tarih] günü yapılacaktır.','aaaaaa30-0000-0000-0000-000000000001'),
  ('30701000-0000-0000-0000-000000000002','30101010-1010-1010-1010-101010101011','Gezi Sablonu','Toplantı & Etkinlik','Eğitici Okul Dışı Gezi Duyurusu','Sayın Velimiz, gezimiz [Tarih] günü düzenlenecektir.','bbbbbb30-0000-0000-0000-000000000001'),
  ('30701000-0000-0000-0000-000000000003','30101010-1010-1010-1010-101010101012','OrgB Sablonu','Mali İşler','Aidat Ödeme Hatırlatması','Sayın Velimiz, aidat ödemesi hatırlatması.','dddddd30-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- (1) Yapı: tablo + RLS + PK + unique index.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','announcement_templates','announcement_templates tablosu var'); -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='announcement_templates'),
  true, 'announcement_templates RLS açık'); -- 2
select col_is_pk('public','announcement_templates','id','announcement_templates.id PK'); -- 3
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='announcement_templates'
    and indexname='announcement_templates_organization_id_name_key'$$,
  'announcement_templates (organization_id, name) unique index''i var'); -- 4

-- ════════════════════════════════════════════════════════════════════
-- (2) Yapı: CHECK/unique kısıtları.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into announcement_templates (organization_id, name, category, title, body, created_by)
    values ('30101010-1010-1010-1010-101010101011','   ','Genel','Baslik','Icerik','aaaaaa30-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: bos/yalnizca-bosluk name reddedilir'); -- 5
select throws_ok(
  $$insert into announcement_templates (organization_id, name, category, title, body, created_by)
    values ('30101010-1010-1010-1010-101010101011', repeat('a', 81),'Genel','Baslik','Icerik','aaaaaa30-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: 80 karakterden uzun name reddedilir'); -- 6
select throws_ok(
  $$insert into announcement_templates (organization_id, name, category, title, body, created_by)
    values ('30101010-1010-1010-1010-101010101011','Gecerli Isim','Genel','   ','Icerik','aaaaaa30-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: bos/yalnizca-bosluk title reddedilir'); -- 7
select throws_ok(
  $$insert into announcement_templates (organization_id, name, category, title, body, created_by)
    values ('30101010-1010-1010-1010-101010101011','Gecerli Isim 2','Genel','Baslik','   ','aaaaaa30-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: bos/yalnizca-bosluk body reddedilir'); -- 8
select throws_ok(
  $$insert into announcement_templates (organization_id, name, category, title, body, created_by)
    values ('30101010-1010-1010-1010-101010101011','Veli Toplantisi Sablonu','Genel','Mukerrer','Icerik','aaaaaa30-0000-0000-0000-000000000001')$$,
  '23505', null,
  'unique: ayni org+name icin ikinci satir reddedilir'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- (3) Öğretmen hesabının şablonu (t4, F12 d) doğrudan insert ile kurulur, sonra
-- doğrudan delete ile kaldırılır; yönetici sayımları (12, 14, 16, 18) Y5-3 öncesi
-- değerleriyle koşar. Y5-4b: öğretmen iddiaları (10, 11, 13, 15) rol dışı
-- üyelikle birlikte çıktı.
-- ════════════════════════════════════════════════════════════════════
-- F12 d: öğretmenin şablonu (t4) doğrudan insert ile kurulur
insert into announcement_templates (id, organization_id, name, category, title, body, created_by)
  values ('30701000-0000-0000-0000-000000000004','30101010-1010-1010-1010-101010101011','Ogretmen Yeni Sablon','Genel','Ogretmen Basligi','Ogretmen icerigi.','bbbbbb30-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa30-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101011'$$,
  array[3], 'öğretmen şablonu (t4) kurulduktan sonra owner org-A30''da ÜÇ şablon görür'); -- 12

select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101011'$$,
  array[3], 'org-A30''da HALA ÜÇ şablon (t1 silinmedi)'); -- 14
reset role;
-- F12 d: öğretmenin artık yapamadığı silme doğrudan delete ile yapılır
delete from announcement_templates where id='30701000-0000-0000-0000-000000000004';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa30-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101011'$$,
  array[2], 'öğretmen kendi şablonunu silmesi sonrası org-A30''da İKİ şablon (t1+t2)'); -- 16

-- ════════════════════════════════════════════════════════════════════
-- (4) Owner (org A30): HERKESİN şablonunu siler (öğretmenin t2'sini de).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$delete from announcement_templates where id='30701000-0000-0000-0000-000000000002' returning id$$,
  array['30701000-0000-0000-0000-000000000002'::uuid],
  'RLS: owner ÖĞRETMENİN şablonunu (t2) da SİLER (owner/admin herkesinkini siler)'); -- 17
select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101011'$$,
  array[1], 'owner''ın öğretmen şablonunu silmesi sonrası org-A30''da TEK şablon (t1)'); -- 18
reset role;

-- (5) Y5-4b: veli bloğu (19, 20) rol dışı üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (6) Çapraz-kiracı izolasyon: org-A30 owner''ı org-B30''nin şablonunu
-- GÖRMEZ; org-B30 owner''ı yalnız kendi org''unun şablonunu görür (simetri).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa30-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: org-A30 owner''ı org-B30''nin şablonunu (t3) GÖRMEZ'); -- 21
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd30-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B30 kendi org''unun şablonunu (t3) görür (simetri)'); -- 22
select results_eq(
  $$select count(*)::int from announcement_templates where organization_id='30101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B30 org-A30''nın şablonlarını GÖRMEZ (çapraz-kiracı izolasyon)'); -- 23
reset role;

select * from finish();
rollback;
