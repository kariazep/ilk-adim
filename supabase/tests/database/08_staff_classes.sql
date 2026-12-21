begin;
create extension if not exists pgtap with schema extensions;
select plan(4); -- Y2-2: 53→51 — personel limiti (personel_limiti) ve abonelik yokken davet (abonelik_yok) iddiaları kalktı (plan kaynaklı sınır ve abonelik kapısı söküldü) · Y5-1: 51→9 — davet ve üyelik yönetimi işlevlerini (create_staff_invitation, resend_staff_invitation, cancel_staff_invitation, change_member_role, set_member_status) sınayan 42 iddia çıktı (işlevler düştü); "askıya alınan teacher sınıf göremez" iddiası KALDI, askıya alma doğrudan update ile kurulur · Y5-2: 9→7 — iki "veli kendi şubesini görür" iddiası çıktı (classes_guardian_select düştü); iki "GÖRMEZ" iddiasının beklentisi is_empty oldu · Y5-3: 7→7 — "teacher C YALNIZ kendi sınıfını görür" iddiası "GÖREMEZ"e çevrildi (classes_select öğretmen dalı düştü) · Y5-4b: 7→4 — teacher C (2) ve veli P (1) iddiaları, iki hesabın fikstürü ve P'ye kurulmuş çocuk / veli satırlarıyla çıktı (rol dışı üyelik yalnız duman dosyasında); org Z velisi Gz'nin cross-org iddiası Gz'nin üyeliği `owner` yapılarak kaldı (F5)

-- ── Kurulum ─────────────────────────────────────────────────────────
-- Org H: owner A, admin B. Y5-3b: C'yi hesabıyla S1'e bağlayan class_teachers fikstürü çıktı
-- (class_teachers.user_id düştü). Y5-4b: teacher C ve parent P hesapları ile P'nin çocuk / veli
-- satırları çıktı (rol dışı üyelik yalnız duman dosyasında).
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa8-0000-0000-0000-000000000001','authenticated','authenticated','owner-h@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbbb8-0000-0000-0000-000000000001','authenticated','authenticated','admin-h@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeeee8-0000-0000-0000-000000000001','authenticated','authenticated','extra-h@test.local', now());
insert into organizations (id, name, slug) values
  ('88888888-8888-8888-8888-888888888888','Okul H','okul-h-test');
insert into organization_members (organization_id, user_id, role) values
  ('88888888-8888-8888-8888-888888888888','aaaaaaa8-0000-0000-0000-000000000001','owner'),
  ('88888888-8888-8888-8888-888888888888','bbbbbbb8-0000-0000-0000-000000000001','admin');
insert into classes (id, organization_id, name, academic_year) values
  ('33333333-3333-3333-3333-333333333381','88888888-8888-8888-8888-888888888888','S1','2026-2027'),
  ('33333333-3333-3333-3333-333333333382','88888888-8888-8888-8888-888888888888','S2','2026-2027');

-- ── Yapı: classes.shift kolonu (Dalga 0.5 Görev 4 — Sabah/Öğle) ─────
select has_column('public','classes','shift', 'classes.shift kolonu var');
select col_type_is('public','classes','shift','text','classes.shift text');

-- ── classes_select: kurucu okulun bütün sınıflarını görür ───────────
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa8-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from classes$$, array[2], 'owner A okulun 2 sınıfını da görür');

-- Ek Görev 14b — org-B (Okul Z) üyesi org-A (Okul H) sınıfını GÖRMEZ
-- (cross-org izolasyon). Org Z: KENDİ şubesi (Z1) + kurucusu Gz — Org H'yle
-- HİÇBİR organization_members ilişkisi YOK. Y5-4b (F5): Gz'nin üyeliği `parent`
-- yerine `owner`; Z'nin çocuk / veli satırları (veli korelasyonu içindi) çıktı.
reset role;
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','66666669-0000-0000-0000-000000000001','authenticated','authenticated','veli-z@test.local', now());
insert into organizations (id, name, slug) values
  ('66666666-6666-6666-6666-666666666666','Okul Z','okul-z-test');
insert into organization_members (organization_id, user_id, role) values
  ('66666666-6666-6666-6666-666666666666','66666669-0000-0000-0000-000000000001','owner');
insert into classes (id, organization_id, name, academic_year) values
  ('66666666-6666-6666-6666-666666660001','66666666-6666-6666-6666-666666666666','Z1','2026-2027');
set local role authenticated;

-- Y5-4b (F5): Gz artık kendi okulunun kurucusu, Z1'i görür; iddia org H'nin şubelerine bakar.
select set_config('request.jwt.claims','{"sub":"66666669-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is_empty(
  $$select id::text from classes where organization_id = '88888888-8888-8888-8888-888888888888'$$,
  'org Z kurucusu Gz org H''nin S1/S2 şubelerini (cross-org) GÖRMEZ');

select * from finish();
rollback;
