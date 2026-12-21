-- Y5-1 (tek yönetici — veritabanı) duman testi: "yönetici görür ve yazar, başka okulun yöneticisi görmez".
-- Kaynak: koşu kartı docs/superpowers/plans/y5-kartlar/y5-1-duman-davet-mfa.md (P1; F1).
-- Y5 söküm koşularının hepsi bu dosya yeşil kalarak ilerler; bu dosya söküm sırasında DEĞİŞMEZ.
-- İskelet / üslup emsali: 146_y4_sinif_ogretmen_personel.sql.
--
-- Fikstür kendi içindedir (seed'e dayanmaz) ve sonunda rollback edilir. Y5'te düşecek kolon ve
-- tablolar KULLANILMAZ (kart F1): sınıf ataması personel kaydıyla kurulur; veli ve personel satırı
-- hesaba bağlanmaz; kampüs yöneticisi atanmaz; kampüs ataması ve davet satırı yazılmaz.
--
-- UUID öneki (dosya no 147): okul A 14700000-…-00000000000a, okul B …00000000000b.
-- Kullanıcılar: a1470000… owner A · f1470000… owner B. Her okulda tek etkin üyelik (owner).
-- Kampüs: A'da tetikleyicinin açtığı "Merkez" + "Kampus 2" (iki etkin kampüs); B'de yalnız "Merkez".
--
-- İddialar: (a) A yöneticisi 32 tablonun her birinde fikstür sayısını TAM görür — 32 ·
-- (d) storage: A yöneticisi iki kovada kendi nesnesini görür, B yöneticisi görmez — 4 ·
-- (c) B yöneticisi aynı 32 tabloda A'nın satırlarından 0 görür — 32 ·
-- (b) A yöneticisinin 13 doğrudan yazma komutu hatasız VE tam 1 satır etkiler — 13. Toplam 81.
--
-- Y5-2 veli bloğu (kart docs/superpowers/plans/y5-kartlar/y5-2-veli-tarafi.md, F1; yalnız ekleme):
-- dosyanın sonunda A okuluna etkin `parent` üyeliği taşıyan bir kullanıcı eklenir (veli kaydına
-- BAĞLANMAZ). Üyelik (a)/(b)/(c)'den SONRA açılır ki (a)'daki organization_members sayısı değişmesin.
-- (e) veli 29 tabloda 0 satır görür; organization_members ve profiles'ta tam 1 (kendi) satır — 31 ·
-- (f) veli child-photos ve report-photos kovalarında 0 nesne görür — 2 ·
-- (g) veli create_absence_notice / get_child_health_summary / log_data_export çağırınca `yetkisiz` — 3.
-- class_teachers (e)'de yok: politika her üyeye açık, veli iddiası Y5-3'te. Toplam 117.
--
-- Y5-3 öğretmen ve muhasebe bloğu (kart docs/superpowers/plans/y5-kartlar/y5-3-ogretmen-muhasebe-erisimi.md,
-- F1; yalnız ekleme): dosyanın sonunda A okuluna etkin `teacher` ve `accounting` üyelikleri eklenir. Y5-3'te
-- ikisi de A'nın iki kampüsüne atanıyordu (yukarıdaki "düşecek kolon ve tablolar KULLANILMAZ" kuralının bilinçli
-- istisnası; iddia bugünün en geniş erişimiyle yazılsın diye); user_locations Y5-4'te kalktı ve atama satırları
-- dosyadan çıktı (öğretmeni sınıfa hesabıyla bağlayan class_teachers.user_id satırı Y5-3b'de çıktı).
-- (h) öğretmen 30 tabloda 0 satır; organization_members ve profiles'ta tam 1 (kendi) satır — 32 ·
-- (i) muhasebe aynı 30 + 2 — 32 · (j) öğretmen ve muhasebe iki kovada A'nın nesnesini görmez — 4 ·
-- (k) veli class_teachers'ta 0 satır görür — 1 · (l) öğretmen get_org_health_consent_status çağırınca
-- `yetkisiz`; öğretmen ve muhasebe için get_pending_counts = '{}'; öğretmen document_catalog'da, muhasebe
-- finance_items'ta A'nın satırlarından 0 görür — 5 · (m) Y5-3'te silinen current_teacher_class_ids,
-- current_teacher_child_ids ve accounting_children_list işlevleri yok — 3. Toplam 194.
--
-- Y5-3b hesap bağı kolonları bloğu (kart docs/superpowers/plans/y5-kartlar/y5-3b-hesap-bagi-kolonlari.md,
-- F1; dosyanın sonuna ekleme): B okuluna bir sınıf fikstürü eklenir (A'nın fikstür sayıları değişmez).
-- (n) yapı — Y5-3b'de silinenler yok: class_teachers.user_id ve staff_members.user_id kolonları;
-- class_teachers.staff_member_id boş olamaz; Y5-3b'de silinen staff_members_kendi_select /
-- staff_leaves_kendi_select politikaları yok; class_teachers_insert politikası user_id ve (Y5-4'te silinen)
-- user_can_access_location anmaz; class_teachers_user_or_staff_check kısıtı yok (Y5-3b) — 6 ·
-- (o) davranış: A yöneticisi save_staff_member'a biçimi bozuk userId gönderir, anahtar yok sayılır ve kayıt
-- oluşur · A yöneticisi B okulunun sınıfına class_teachers satırı ekleyemez (42501) · A yöneticisi
-- log_staff_export çağırır, işlem kaydında yol = 'yonetici' · öğretmen log_staff_export çağırınca
-- `yetkisiz` — 4. Toplam 204.
--
-- Y5-4 kampüs–hesap eşlemesi bloğu (kart docs/superpowers/plans/y5-kartlar/y5-4-kampus-hesap-eslemesi.md,
-- F1; dosyanın sonuna ekleme): A okuluna etkin bir `admin` üyeliği, Kampus 2'ye bir çocuk ve Merkez'e bir
-- etkin + bir pasif personel kaydı eklenir — hepsi sayım iddialarından SONRA ((a) … (o) sayıları değişmez).
-- (p) yapı — Y5-4'te silinenler yok: user_locations tablosu, locations.manager_id kolonu, assign_default_location
-- ve user_can_access_location işlevleri, org_member_default_location tetikleyicisi; current_location_ids ve
-- g41_actor_location_ids gövdeleri Y5-4'ten beri user_locations, 'teacher', 'accounting' anmaz; iki pano
-- görünümünün tanımı organization_members ve user_locations anmaz ve ikisi de security_invoker=true taşır — 9 ·
-- (q) davranış: current_location_ids(A) A kurucusu için 2, A yöneticisi için 2 kampüs döner; yönetici A'nın iki
-- kampüsündeki iki çocuğu da görür; öğretmen, muhasebe ve B kurucusu için current_location_ids(A) 0 satır;
-- A kurucusu v_dashboard_stats_by_location'da Merkez'in staff_count'unu etkin personel kaydı sayısı (2) olarak
-- görür — 7. Toplam 220.
--
-- Y5-4b yapısal karşılık bloğu (kart docs/superpowers/plans/y5-kartlar/y5-4b-pgtap-rol-disi-uyelik.md, F1;
-- K-Y5-14 (a); dosyanın sonuna ekleme, yeni fikstür yok). Öbür pgTAP dosyalarındaki öğretmen / veli /
-- muhasebe üyelikleri ve o kimliklerle koşan iddialar bu koşuda kalktı; rol dışı üyelik yalnız bu dosyada
-- yaşar. 44_muhasebe_rol.sql ve 144_g114_profil_uyelik_rls.sql silindi (karşılıkları bu dosyada).
-- (r) yapı: rol kapısı (role_can ya da 'owner' sabiti) taşımayan public + storage politikaları tam 7;
-- hiçbir politika 'teacher' / 'parent' / 'accounting' sabiti taşımaz; authenticated rolünün çağırabildiği,
-- rol kapısı taşımayan public işlevler tam 17 · tanımsız rol değeri ('muhasebe') üyelik rol kısıtına
-- takılır (23514; Y5-4b'de silinen 44_muhasebe_rol.sql'den taşındı) · davranış: veli için current_location_ids(A) boş;
-- veli, öğretmen ve muhasebe v_dashboard_stats üzerinden A'nın sayılarını göremez (0), A kurucusu görür
-- (> 0; olumlu eş) — 9. Toplam 229. Yeni bir politika ya da işlev rol kapısı olmadan eklenirse iki liste
-- iddiası kırmızıya döner.

begin;
create extension if not exists pgtap with schema extensions;
select plan(229); -- Y5-4b: 220→229 — (r) yapısal karşılık bloğu (9 iddia)

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres olarak)
-- ════════════════════════════════════════════════════════════════════

-- profiles satırı auth.users tetikleyicisiyle (handle_new_user) açılır.
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','a1470000-0000-0000-0000-000000000001','authenticated','authenticated','owner-a147@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','f1470000-0000-0000-0000-000000000001','authenticated','authenticated','owner-b147@test.local', now());

insert into organizations (id, name, slug) values
  ('14700000-0000-0000-0000-00000000000a','Okul A147','okul-a147-test'),
  ('14700000-0000-0000-0000-00000000000b','Okul B147','okul-b147-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('14700000-0000-0000-0000-00000000000a','a1470000-0000-0000-0000-000000000001','owner','active'),
  ('14700000-0000-0000-0000-00000000000b','f1470000-0000-0000-0000-000000000001','owner','active');

-- İkinci etkin kampüs (A). Çok kampüslü okulda location_id varsayılanı boş kalır; satırlar açıkça verir.
insert into locations (id, organization_id, name) values
  ('14700001-0000-0000-0000-000000000002','14700000-0000-0000-0000-00000000000a','Kampus 2');

create temp table y5_kampus on commit drop as
  select id as merkez from locations
  where organization_id = '14700000-0000-0000-0000-00000000000a' and name = 'Merkez';
grant select on y5_kampus to authenticated;

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('14701000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','Sinif147','2026-2027',
     (select merkez from y5_kampus));

-- class_id dolu çocuk eklenince sync_class_membership_trg 1 class_memberships satırı açar.
insert into children (id, organization_id, first_name, last_name, birth_date, class_id, location_id) values
  ('14702000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','Cocuk','Y5','2022-03-01',
     '14701000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

insert into guardians (id, organization_id, full_name, phone) values
  ('14703000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','Veli Y5','05551234567');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','14703000-0000-0000-0000-000000000001','anne', true, true);

-- İki personel: biri Merkez, biri Kampus 2 (ikincisi (b)'deki atama ekle / sil için).
insert into staff_members (id, organization_id, name, role, default_shift, location_id) values
  ('14704000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','Ogretmen147 1','ogretmen','sabah',
     (select merkez from y5_kampus)),
  ('14704000-0000-0000-0000-000000000002','14700000-0000-0000-0000-00000000000a','Ogretmen147 2','ogretmen','sabah',
     '14700001-0000-0000-0000-000000000002');

insert into class_teachers (organization_id, class_id, staff_member_id, is_lead) values
  ('14700000-0000-0000-0000-00000000000a','14701000-0000-0000-0000-000000000001','14704000-0000-0000-0000-000000000001', true);

insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, requested_by) values
  ('14700000-0000-0000-0000-00000000000a','14704000-0000-0000-0000-000000000001','yillik','2026-10-01','2026-10-02',
     'a1470000-0000-0000-0000-000000000001');

insert into daily_bulletins (id, organization_id, location_id, class_id, created_by, bulletin_date, title) values
  ('14705000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a',(select merkez from y5_kampus),
     '14701000-0000-0000-0000-000000000001','a1470000-0000-0000-0000-000000000001','2026-09-01','Bulten147');

insert into bulletin_child_notes (organization_id, bulletin_id, child_id, note) values
  ('14700000-0000-0000-0000-00000000000a','14705000-0000-0000-0000-000000000001','14702000-0000-0000-0000-000000000001','Not147');

insert into bulletin_photos (organization_id, bulletin_id, storage_path, uploaded_by) values
  ('14700000-0000-0000-0000-00000000000a','14705000-0000-0000-0000-000000000001','y5-duman-147/bulten.png',
     'a1470000-0000-0000-0000-000000000001');

insert into invoices (id, organization_id, child_id, due_date, amount, location_id) values
  ('14706000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001',
     '2026-10-05', 1000, (select merkez from y5_kampus));

insert into invoice_items (organization_id, invoice_id, sira, tur, ad, tutar) values
  ('14700000-0000-0000-0000-00000000000a','14706000-0000-0000-0000-000000000001', 1, 'aidat', 'Aidat147', 1000);

insert into payments (id, organization_id, invoice_id, amount, paid_at, received_by, location_id) values
  ('14707000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','14706000-0000-0000-0000-000000000001',
     500, '2026-10-01','a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

insert into payment_receipts (organization_id, location_id, invoice_id, child_id, submitted_by, file_path, file_mime) values
  ('14700000-0000-0000-0000-00000000000a',(select merkez from y5_kampus),'14706000-0000-0000-0000-000000000001',
     '14702000-0000-0000-0000-000000000001','a1470000-0000-0000-0000-000000000001','y5-duman-147/dekont.pdf','application/pdf');

insert into generated_documents (organization_id, child_id, tur, file_path, surum, byte_size) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','acil-durum-formu',
     'y5-duman-147/acil.pdf','v1', 100);

insert into attendance (organization_id, child_id, class_id, date, status, recorded_by, location_id) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','14701000-0000-0000-0000-000000000001',
     '2026-09-01','present','a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

insert into daily_reports (organization_id, child_id, date, created_by, location_id) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','2026-09-01',
     'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

insert into announcements (id, organization_id, title, body, created_by, location_id) values
  ('14708000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','Duyuru147','Metin147',
     'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

-- Etkinlik ikinci kampüste: owner'ın iki kampüsü de gördüğünü sınar.
insert into events (id, organization_id, title, event_date, type, created_by, location_id) values
  ('14709000-0000-0000-0000-000000000001','14700000-0000-0000-0000-00000000000a','Etkinlik147','2026-10-10',
     'okul_etkinligi','a1470000-0000-0000-0000-000000000001','14700001-0000-0000-0000-000000000002');

insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, requested_by, location_id) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','2026-09-03','2026-09-04',
     'hastalik','a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

insert into child_contacts (organization_id, child_id, name, relationship, phone) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','Teyze147','teyze','05559876543');

insert into child_documents (organization_id, child_id, doc_type) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','asi-karti');

insert into child_health_profiles (organization_id, child_id) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001');

insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by, location_id) values
  ('14700000-0000-0000-0000-00000000000a','hatirlatma','uretildi','Hatirlatma147','Tum veliler', 1,
     'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted) values
  ('14700000-0000-0000-0000-00000000000a','child','14702000-0000-0000-0000-000000000001','photo','v1', true);

insert into kvkk_requests (organization_id, guardian_id, request_type) values
  ('14700000-0000-0000-0000-00000000000a','14703000-0000-0000-0000-000000000001','duzeltme');

insert into media_items (organization_id, class_id, uploaded_by, title, storage_path, content_type, location_id) values
  ('14700000-0000-0000-0000-00000000000a','14701000-0000-0000-0000-000000000001','a1470000-0000-0000-0000-000000000001',
     'Medya147','y5-duman-147/medya.png','image', (select merkez from y5_kampus));

insert into medication_logs (organization_id, child_id, medication, given_by, location_id) values
  ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','Surup147',
     'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus));

-- Servis güzergâhı ikinci kampüste.
insert into service_routes (organization_id, name, location_id) values
  ('14700000-0000-0000-0000-00000000000a','Guzergah147','14700001-0000-0000-0000-000000000002');

-- Storage: yol = <okul>/<çocuk>/<dosya> (child_photos_select / report_photos_select politikaları).
insert into storage.objects (bucket_id, name) values
  ('child-photos', '14700000-0000-0000-0000-00000000000a/14702000-0000-0000-0000-000000000001/y5-duman.png'),
  ('report-photos', '14700000-0000-0000-0000-00000000000a/14702000-0000-0000-0000-000000000001/y5-duman.png');

-- ════════════════════════════════════════════════════════════════════
-- Yardımcılar (SECURITY INVOKER: çağıranın rolü ve RLS geçerli)
-- ════════════════════════════════════════════════════════════════════

create function pg_temp.y5_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- Okul A'ya ait satır sayısı; profiles'ta okul kolonu yok, A'nın fikstür kullanıcısıyla süzülür.
create function pg_temp.y5_say(tablo text) returns int language plpgsql as $$
declare n int;
begin
  if tablo = 'profiles' then
    select count(*)::int into n from public.profiles where id = 'a1470000-0000-0000-0000-000000000001';
  else
    execute format('select count(*)::int from public.%I where organization_id = %L',
                   tablo, '14700000-0000-0000-0000-00000000000a') into n;
  end if;
  return n;
end $$;

-- Yazma komutunu çalıştırır; tam 1 satır etkilemezse hata fırlatır (RLS'in 0 satırla sessizce
-- "başarılı" dönmesi lives_ok'u sahte yeşile çeviremesin).
create function pg_temp.y5_tek_satir(komut text) returns void language plpgsql as $$
declare n bigint;
begin
  execute komut;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'beklenen 1 satir, etkilenen %', n;
  end if;
end $$;

-- 32 tablo ve fikstür satır sayısı (tek kaynak; (a) ve (c) bunu okur).
create temp table y5_tablo (tablo text primary key, adet int not null) on commit drop;
insert into y5_tablo values
  ('absence_notices', 1), ('announcements', 1), ('attendance', 1), ('bulletin_child_notes', 1),
  ('bulletin_photos', 1), ('child_contacts', 1), ('child_documents', 1), ('child_guardians', 1),
  ('child_health_profiles', 1), ('children', 1), ('class_memberships', 1), ('class_teachers', 1),
  ('classes', 1), ('communication_logs', 1), ('consents', 1), ('daily_bulletins', 1),
  ('daily_reports', 1), ('events', 1), ('generated_documents', 1), ('guardians', 1),
  ('invoice_items', 1), ('invoices', 1), ('kvkk_requests', 1), ('media_items', 1),
  ('medication_logs', 1), ('organization_members', 1), ('payment_receipts', 1), ('payments', 1),
  ('profiles', 1), ('service_routes', 1), ('staff_leaves', 1), ('staff_members', 2);
grant select on y5_tablo to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- (a) A yöneticisi 32 tablonun her birinde fikstür sayısını TAM görür — 32 iddia
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('a1470000-0000-0000-0000-000000000001');

select is(pg_temp.y5_say(tablo), adet,
          format('a: A yöneticisi %s tablosunda fikstürün tamamını görür (%s)', tablo, adet))
from y5_tablo order by tablo;

-- ════════════════════════════════════════════════════════════════════
-- (d) storage — A yöneticisi kendi nesnesini görür (2 iddia)
-- ════════════════════════════════════════════════════════════════════

select is((select count(*)::int from storage.objects
           where bucket_id = 'child-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  1, 'd: A yöneticisi child-photos kovasında kendi okulunun nesnesini görür');
select is((select count(*)::int from storage.objects
           where bucket_id = 'report-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  1, 'd: A yöneticisi report-photos kovasında kendi okulunun nesnesini görür');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (c) B yöneticisi aynı 32 tabloda A'nın satırlarından 0 görür — 32 iddia
-- (d) storage — B yöneticisi A'nın nesnesini görmez (2 iddia)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('f1470000-0000-0000-0000-000000000001');

select is(pg_temp.y5_say(tablo), 0,
          format('c: B yöneticisi %s tablosunda A okulunun satırlarını görmez', tablo))
from y5_tablo order by tablo;

select is((select count(*)::int from storage.objects
           where bucket_id = 'child-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'd: B yöneticisi child-photos kovasında A okulunun nesnesini görmez');
select is((select count(*)::int from storage.objects
           where bucket_id = 'report-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'd: B yöneticisi report-photos kovasında A okulunun nesnesini görmez');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (b) A yöneticisinin 13 doğrudan yazma komutu: hatasız VE tam 1 satır — 13 iddia
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('a1470000-0000-0000-0000-000000000001');

select lives_ok($$select pg_temp.y5_tek_satir($q$
  insert into public.announcements (id, organization_id, title, body, created_by, location_id)
  values ('14708000-0000-0000-0000-000000000002','14700000-0000-0000-0000-00000000000a','Duyuru147 b','Metin147 b',
          'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus))$q$)$$,
  'b: A yöneticisi announcements INSERT (1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  update public.announcements set title = 'Duyuru147 guncel'
  where id = '14708000-0000-0000-0000-000000000001'$q$)$$,
  'b: A yöneticisi announcements UPDATE (1 satır)');

select lives_ok($$select pg_temp.y5_tek_satir($q$
  insert into public.attendance (organization_id, child_id, class_id, date, status, recorded_by, location_id)
  values ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001',
          '14701000-0000-0000-0000-000000000001','2026-09-02','present',
          'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus))$q$)$$,
  'b: A yöneticisi attendance INSERT (1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  update public.attendance set status = 'late'
  where child_id = '14702000-0000-0000-0000-000000000001' and date = '2026-09-01'$q$)$$,
  'b: A yöneticisi attendance UPDATE (1 satır)');

select lives_ok($$select pg_temp.y5_tek_satir($q$
  insert into public.class_teachers (organization_id, class_id, staff_member_id)
  values ('14700000-0000-0000-0000-00000000000a','14701000-0000-0000-0000-000000000001',
          '14704000-0000-0000-0000-000000000002')$q$)$$,
  'b: A yöneticisi class_teachers INSERT (personel kaydıyla, 1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  delete from public.class_teachers
  where class_id = '14701000-0000-0000-0000-000000000001'
    and staff_member_id = '14704000-0000-0000-0000-000000000002'$q$)$$,
  'b: A yöneticisi class_teachers DELETE (1 satır)');

select lives_ok($$select pg_temp.y5_tek_satir($q$
  insert into public.classes (id, organization_id, name, academic_year, location_id)
  values ('14701000-0000-0000-0000-000000000002','14700000-0000-0000-0000-00000000000a','Sinif147 b','2026-2027',
          '14700001-0000-0000-0000-000000000002')$q$)$$,
  'b: A yöneticisi classes INSERT (ikinci kampüse, 1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  update public.classes set name = 'Sinif147 guncel'
  where id = '14701000-0000-0000-0000-000000000001'$q$)$$,
  'b: A yöneticisi classes UPDATE (1 satır)');

select lives_ok($$select pg_temp.y5_tek_satir($q$
  insert into public.daily_reports (organization_id, child_id, date, created_by, location_id)
  values ('14700000-0000-0000-0000-00000000000a','14702000-0000-0000-0000-000000000001','2026-09-02',
          'a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus))$q$)$$,
  'b: A yöneticisi daily_reports INSERT (1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  update public.daily_reports set mood = 'happy'
  where child_id = '14702000-0000-0000-0000-000000000001' and date = '2026-09-01'$q$)$$,
  'b: A yöneticisi daily_reports UPDATE (1 satır)');

select lives_ok($$select pg_temp.y5_tek_satir($q$
  insert into public.events (id, organization_id, title, event_date, type, created_by, location_id)
  values ('14709000-0000-0000-0000-000000000002','14700000-0000-0000-0000-00000000000a','Etkinlik147 b',
          '2026-10-11','diger','a1470000-0000-0000-0000-000000000001', (select merkez from y5_kampus))$q$)$$,
  'b: A yöneticisi events INSERT (1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  update public.events set title = 'Etkinlik147 guncel'
  where id = '14709000-0000-0000-0000-000000000001'$q$)$$,
  'b: A yöneticisi events UPDATE (ikinci kampüsteki satır, 1 satır)');
select lives_ok($$select pg_temp.y5_tek_satir($q$
  delete from public.events
  where id = '14709000-0000-0000-0000-000000000002'$q$)$$,
  'b: A yöneticisi events DELETE (1 satır)');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Y5-2 veli fikstürü (postgres olarak): A okulunda etkin `parent` üyeliği.
-- Veli kaydına (guardians) BAĞLANMAZ. events fikstür satırının meb_key'i boştur.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','c1470000-0000-0000-0000-000000000001','authenticated','authenticated','veli-a147@test.local', now());

insert into organization_members (organization_id, user_id, role, status) values
  ('14700000-0000-0000-0000-00000000000a','c1470000-0000-0000-0000-000000000001','parent','active');

-- ════════════════════════════════════════════════════════════════════
-- (e) veli 29 tabloda 0 satır; organization_members ve profiles'ta tam 1 (kendi) satır — 31 iddia
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('c1470000-0000-0000-0000-000000000001');

select is(pg_temp.y5_say(tablo), 0,
          format('e: veli %s tablosunda A okulunun satırlarını görmez', tablo))
from y5_tablo
where tablo not in ('class_teachers', 'organization_members', 'profiles')
order by tablo;

select is((select count(*)::int from public.organization_members), 1,
  'e: veli organization_members tablosunda yalnız kendi üyeliğini görür (1)');
select is((select count(*)::int from public.profiles), 1,
  'e: veli profiles tablosunda yalnız kendi profilini görür (1)');

-- ════════════════════════════════════════════════════════════════════
-- (f) storage — veli iki kovada A okulunun nesnesini görmez (2 iddia)
-- ════════════════════════════════════════════════════════════════════

select is((select count(*)::int from storage.objects
           where bucket_id = 'child-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'f: veli child-photos kovasında A okulunun nesnesini görmez');
select is((select count(*)::int from storage.objects
           where bucket_id = 'report-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'f: veli report-photos kovasında A okulunun nesnesini görmez');

-- ════════════════════════════════════════════════════════════════════
-- (g) veli üç işlevi çağırınca `yetkisiz` (3 iddia)
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.create_absence_notice('14700000-0000-0000-0000-00000000000a',
      '14702000-0000-0000-0000-000000000001',
      (now() at time zone 'Europe/Istanbul')::date, (now() at time zone 'Europe/Istanbul')::date,
      'hastalik', 'Duman147')$$,
  'P0001', 'yetkisiz', 'g: veli create_absence_notice çağıramaz (yetkisiz)');
select throws_ok(
  $$select public.get_child_health_summary('14700000-0000-0000-0000-00000000000a',
      '14702000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz', 'g: veli get_child_health_summary çağıramaz (yetkisiz)');
select throws_ok(
  $$select public.log_data_export('14700000-0000-0000-0000-00000000000a',
      '14702000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz', 'g: veli log_data_export çağıramaz (yetkisiz)');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Y5-3 öğretmen ve muhasebe fikstürü (postgres olarak): A okulunda etkin `teacher` ve `accounting`
-- üyelikleri. Y5-3'teki kampüs ataması (user_locations, bilinçli istisna) Y5-4'te tabloyla birlikte
-- dosyadan çıktı. Öğretmeni sınıfa hesabıyla bağlayan class_teachers.user_id satırı Y5-3b'de çıktı
-- (kolon kalktı). Üyelikler (a)/(b)/(c)/(e)'den SONRA açılır ki o iddiaların sayıları değişmesin.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','d1470000-0000-0000-0000-000000000001','authenticated','authenticated','ogretmen-a147@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','e1470000-0000-0000-0000-000000000001','authenticated','authenticated','muhasebe-a147@test.local', now());

insert into organization_members (organization_id, user_id, role, status) values
  ('14700000-0000-0000-0000-00000000000a','d1470000-0000-0000-0000-000000000001','teacher','active'),
  ('14700000-0000-0000-0000-00000000000a','e1470000-0000-0000-0000-000000000001','accounting','active');

-- ════════════════════════════════════════════════════════════════════
-- (h) öğretmen 30 tabloda 0 satır; organization_members ve profiles'ta tam 1 (kendi) satır — 32 iddia
-- (j) storage — öğretmen iki kovada A okulunun nesnesini görmez (2 iddia)
-- (l) öğretmen: get_org_health_consent_status `yetkisiz`, get_pending_counts boş, document_catalog 0 (3 iddia)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('d1470000-0000-0000-0000-000000000001');

select is(pg_temp.y5_say(tablo), 0,
          format('h: öğretmen %s tablosunda A okulunun satırlarını görmez', tablo))
from y5_tablo
where tablo not in ('organization_members', 'profiles')
order by tablo;

select is((select count(*)::int from public.organization_members), 1,
  'h: öğretmen organization_members tablosunda yalnız kendi üyeliğini görür (1)');
select is((select count(*)::int from public.profiles), 1,
  'h: öğretmen profiles tablosunda yalnız kendi profilini görür (1)');

select is((select count(*)::int from storage.objects
           where bucket_id = 'child-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'j: öğretmen child-photos kovasında A okulunun nesnesini görmez');
select is((select count(*)::int from storage.objects
           where bucket_id = 'report-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'j: öğretmen report-photos kovasında A okulunun nesnesini görmez');

select throws_ok(
  $$select public.get_org_health_consent_status('14700000-0000-0000-0000-00000000000a')$$,
  'P0001', 'yetkisiz', 'l: öğretmen get_org_health_consent_status çağıramaz (yetkisiz)');
select is(public.get_pending_counts('14700000-0000-0000-0000-00000000000a', null), '{}'::jsonb,
  'l: öğretmen için get_pending_counts boş nesne döner');
select is((select count(*)::int from public.document_catalog
           where organization_id = '14700000-0000-0000-0000-00000000000a'), 0,
  'l: öğretmen document_catalog tablosunda A okulunun satırlarını görmez');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (i) muhasebe 30 tabloda 0 satır; organization_members ve profiles'ta tam 1 (kendi) satır — 32 iddia
-- (j) storage — muhasebe iki kovada A okulunun nesnesini görmez (2 iddia)
-- (l) muhasebe: get_pending_counts boş, finance_items 0 (2 iddia)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('e1470000-0000-0000-0000-000000000001');

select is(pg_temp.y5_say(tablo), 0,
          format('i: muhasebe %s tablosunda A okulunun satırlarını görmez', tablo))
from y5_tablo
where tablo not in ('organization_members', 'profiles')
order by tablo;

select is((select count(*)::int from public.organization_members), 1,
  'i: muhasebe organization_members tablosunda yalnız kendi üyeliğini görür (1)');
select is((select count(*)::int from public.profiles), 1,
  'i: muhasebe profiles tablosunda yalnız kendi profilini görür (1)');

select is((select count(*)::int from storage.objects
           where bucket_id = 'child-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'j: muhasebe child-photos kovasında A okulunun nesnesini görmez');
select is((select count(*)::int from storage.objects
           where bucket_id = 'report-photos' and name like '14700000-0000-0000-0000-00000000000a/%'),
  0, 'j: muhasebe report-photos kovasında A okulunun nesnesini görmez');

select is(public.get_pending_counts('14700000-0000-0000-0000-00000000000a', null), '{}'::jsonb,
  'l: muhasebe için get_pending_counts boş nesne döner');
select is((select count(*)::int from public.finance_items
           where organization_id = '14700000-0000-0000-0000-00000000000a'), 0,
  'l: muhasebe finance_items tablosunda A okulunun satırlarını görmez');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (k) veli class_teachers tablosunda 0 satır görür (1 iddia; Y5-2 kartının bıraktığı iddia)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('c1470000-0000-0000-0000-000000000001');

select is(pg_temp.y5_say('class_teachers'), 0,
  'k: veli class_teachers tablosunda A okulunun satırlarını görmez');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (m) öğretmen yardımcıları ve muhasebe çocuk listesi yok (3 iddia)
-- ════════════════════════════════════════════════════════════════════

select hasnt_function('public'::name, 'current_teacher_class_ids'::name,
  'm: current_teacher_class_ids işlevi yok'::text);
select hasnt_function('public'::name, 'current_teacher_child_ids'::name,
  'm: current_teacher_child_ids işlevi yok'::text);
select hasnt_function('public'::name, 'accounting_children_list'::name,
  'm: accounting_children_list işlevi yok'::text);

-- ════════════════════════════════════════════════════════════════════
-- Y5-3b fikstürü (postgres olarak): B okulunda bir sınıf ((o) ikinci iddia için; A'nın sayıları
-- değişmez) ve iki yardımcı.
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('14701000-0000-0000-0000-0000000000b1','14700000-0000-0000-0000-00000000000b','SinifB147','2026-2027',
     (select id from locations where organization_id = '14700000-0000-0000-0000-00000000000b' and name = 'Merkez'));

-- save_staff_member'ı biçimi bozuk userId ile çağırır; kayıt oluşmazsa hata fırlatır.
create function pg_temp.y5_personel_kaydet() returns void language plpgsql as $$
declare v_id uuid;
begin
  v_id := public.save_staff_member('14700000-0000-0000-0000-00000000000a'::uuid, null, jsonb_build_object(
    'name', 'Duman147 o', 'role', 'idari', 'defaultShift', 'sabah', 'weeklyShifts', '{}'::jsonb,
    'userId', 'bozuk-kimlik', 'locationId', '14700001-0000-0000-0000-000000000002', 'active', true));
  if v_id is null or not exists (
    select 1 from public.staff_members
    where id = v_id and organization_id = '14700000-0000-0000-0000-00000000000a' and name = 'Duman147 o'
  ) then
    raise exception 'personel kaydi olusmadi';
  end if;
end $$;

-- log_staff_export'u çağırır; işlem kaydında yol = 'yonetici' satırı yoksa hata fırlatır.
create function pg_temp.y5_personel_disa_aktar() returns void language plpgsql as $$
begin
  perform public.log_staff_export(jsonb_build_object(
    'organization_id', '14700000-0000-0000-0000-00000000000a',
    'staff_id', '14704000-0000-0000-0000-000000000001'));
  if not exists (
    select 1 from public.audit_log
    where organization_id = '14700000-0000-0000-0000-00000000000a' and action = 'data.exported'
      and entity_type = 'staff' and entity_id = '14704000-0000-0000-0000-000000000001'
      and actor_id = auth.uid() and diff->>'yol' = 'yonetici'
  ) then
    raise exception 'yonetici yolu islem kaydi yok';
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- (n) yapı: hesap bağı kolonları, iki "kendi" politikası ve hesap dalı yok (6 iddia)
-- ════════════════════════════════════════════════════════════════════

select hasnt_column('public'::name, 'class_teachers'::name, 'user_id'::name,
  'n: class_teachers.user_id kolonu yok'::text);
select hasnt_column('public'::name, 'staff_members'::name, 'user_id'::name,
  'n: staff_members.user_id kolonu yok'::text);
select col_not_null('public'::name, 'class_teachers'::name, 'staff_member_id'::name,
  'n: class_teachers.staff_member_id boş olamaz'::text);
select is_empty(
  $$select policyname from pg_policies
    where schemaname = 'public'
      and policyname in ('staff_members_kendi_select', 'staff_leaves_kendi_select')$$,
  'n: staff_members_kendi_select ve staff_leaves_kendi_select politikaları yok');
select ok(
  (select with_check !~ 'user_id' and with_check !~ 'user_can_access_location'
   from pg_policies
   where schemaname = 'public' and tablename = 'class_teachers' and policyname = 'class_teachers_insert'),
  'n: class_teachers_insert politikası user_id ve user_can_access_location anmaz');
select is_empty(
  $$select conname from pg_constraint where conname = 'class_teachers_user_or_staff_check'$$,
  'n: class_teachers_user_or_staff_check kısıtı yok');

-- ════════════════════════════════════════════════════════════════════
-- (o) davranış (4 iddia)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('a1470000-0000-0000-0000-000000000001');

select lives_ok($$select pg_temp.y5_personel_kaydet()$$,
  'o: A yöneticisi save_staff_member çağrısında bozuk userId yok sayılır, kayıt oluşur');
select throws_ok($$
  insert into public.class_teachers (organization_id, class_id, staff_member_id)
  values ('14700000-0000-0000-0000-00000000000a','14701000-0000-0000-0000-0000000000b1',
          '14704000-0000-0000-0000-000000000002')$$,
  '42501', null, 'o: A yöneticisi B okulunun sınıfına class_teachers satırı ekleyemez (42501)');
select lives_ok($$select pg_temp.y5_personel_disa_aktar()$$,
  'o: A yöneticisi log_staff_export çağırır, işlem kaydında yol = yonetici');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('d1470000-0000-0000-0000-000000000001');

select throws_ok(
  $$select public.log_staff_export(jsonb_build_object(
      'organization_id', '14700000-0000-0000-0000-00000000000a',
      'staff_id', '14704000-0000-0000-0000-000000000001'))$$,
  'P0001', 'yetkisiz', 'o: öğretmen log_staff_export çağırınca yetkisiz');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Y5-4 fikstürü (postgres olarak; bütün sayım iddialarından SONRA): A okulunda etkin `admin` üyeliği
-- (kampüse atanmaz), Kampus 2'de bir çocuk (Merkez'deki fikstür çocuğuyla kampüs başına bir çocuk) ve
-- Merkez'de bir etkin + bir pasif personel kaydı. Merkez'in etkin personel kaydı sayısı böylece 2 olur
-- (14704000…001 + …003; …004 pasif, sayılmaz). Eski staff_count A kurucusunu her kampüste 1 sayıyordu;
-- beklenen 2, eski tanımla kırmızı görülsün diye.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','b1470000-0000-0000-0000-000000000001','authenticated','authenticated','yonetici-a147@test.local', now());

insert into organization_members (organization_id, user_id, role, status) values
  ('14700000-0000-0000-0000-00000000000a','b1470000-0000-0000-0000-000000000001','admin','active');

insert into children (id, organization_id, first_name, last_name, birth_date, location_id) values
  ('14702000-0000-0000-0000-000000000002','14700000-0000-0000-0000-00000000000a','Cocuk2','Y5','2022-05-01',
     '14700001-0000-0000-0000-000000000002');

insert into staff_members (id, organization_id, name, role, default_shift, location_id, active) values
  ('14704000-0000-0000-0000-000000000003','14700000-0000-0000-0000-00000000000a','Ogretmen147 3','ogretmen','sabah',
     (select merkez from y5_kampus), true),
  ('14704000-0000-0000-0000-000000000004','14700000-0000-0000-0000-00000000000a','Ogretmen147 4','ogretmen','sabah',
     (select merkez from y5_kampus), false);

-- ════════════════════════════════════════════════════════════════════
-- (p) yapı: kampüs–hesap eşlemesi yok; çözücüler ve pano görünümleri hesaba bakmaz (9 iddia)
-- ════════════════════════════════════════════════════════════════════

select hasnt_table('public'::name, 'user_locations'::name,
  'p: user_locations tablosu yok'::text);
select hasnt_column('public'::name, 'locations'::name, 'manager_id'::name,
  'p: locations.manager_id kolonu yok'::text);
select hasnt_function('public'::name, 'assign_default_location'::name,
  'p: assign_default_location işlevi yok'::text);
select hasnt_function('public'::name, 'user_can_access_location'::name,
  'p: user_can_access_location işlevi yok'::text);
select is_empty(
  $$select tgname from pg_trigger where tgname = 'org_member_default_location'$$,
  'p: org_member_default_location tetikleyicisi yok');
select ok(
  pg_get_functiondef('public.current_location_ids(uuid)'::regprocedure)
    !~ 'user_locations|''teacher''|''accounting''',
  'p: current_location_ids gövdesi user_locations, teacher ve accounting anmaz');
select ok(
  pg_get_functiondef('public.g41_actor_location_ids(uuid, uuid)'::regprocedure)
    !~ 'user_locations|''teacher''|''accounting''',
  'p: g41_actor_location_ids gövdesi user_locations, teacher ve accounting anmaz');
select ok(
  pg_get_viewdef('public.v_dashboard_stats_by_location'::regclass) !~ 'organization_members|user_locations'
    and (select reloptions from pg_class where oid = 'public.v_dashboard_stats_by_location'::regclass)
        @> array['security_invoker=true'],
  'p: v_dashboard_stats_by_location organization_members ve user_locations anmaz, security_invoker=true');
select ok(
  pg_get_viewdef('public.v_dashboard_stats'::regclass) !~ 'organization_members|user_locations'
    and (select reloptions from pg_class where oid = 'public.v_dashboard_stats'::regclass)
        @> array['security_invoker=true'],
  'p: v_dashboard_stats organization_members ve user_locations anmaz, security_invoker=true');

-- ════════════════════════════════════════════════════════════════════
-- (q) davranış: kurucu ve yönetici bütün kampüsleri görür, öbür roller hiçbirini (7 iddia)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y5_jwt('a1470000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.current_location_ids('14700000-0000-0000-0000-00000000000a')), 2,
  'q: A kurucusu için current_location_ids(A) iki kampüs döner');
select is((select staff_count::int from public.v_dashboard_stats_by_location
           where location_id = (select merkez from y5_kampus)), 2,
  'q: A kurucusu Merkez kampüsünün staff_count değerini etkin personel kaydı sayısı (2) olarak görür');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('b1470000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.current_location_ids('14700000-0000-0000-0000-00000000000a')), 2,
  'q: A yöneticisi (admin) için current_location_ids(A) iki kampüs döner');
select is((select count(*)::int from public.children
           where organization_id = '14700000-0000-0000-0000-00000000000a'), 2,
  'q: A yöneticisi (admin) iki kampüsteki çocukların ikisini de görür');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('d1470000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.current_location_ids('14700000-0000-0000-0000-00000000000a')), 0,
  'q: öğretmen için current_location_ids(A) boş döner');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('e1470000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.current_location_ids('14700000-0000-0000-0000-00000000000a')), 0,
  'q: muhasebe için current_location_ids(A) boş döner');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('f1470000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.current_location_ids('14700000-0000-0000-0000-00000000000a')), 0,
  'q: B kurucusu için current_location_ids(A) boş döner');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (r) Y5-4b yapısal karşılık: rol kapısız politika ve işlev listeleri kilitli; tanımsız rol reddedilir;
-- rol dışı üye pano sayılarını göremez (9 iddia). Liste iddialarında pg_policies / pg_proc ad kolonları
-- "C" harmanlamalıdır; soldaki sütun collate "default" ile yazılır (yoksa karşılaştırma hata verir).
-- ════════════════════════════════════════════════════════════════════

select results_eq(
  $$select (schemaname || '.' || tablename || '.' || policyname)::text collate "default"
      from pg_policies
     where schemaname in ('public', 'storage')
       and coalesce(qual, '') || coalesce(with_check, '') !~ 'role_can\('
       and coalesce(qual, '') || coalesce(with_check, '') !~ '''owner'''
     order by 1$$,
  $$values ('public.legal_texts.legal_texts_select'::text),
           ('public.locations.locations_select'),
           ('public.organization_settings.organization_settings_uye_select'),
           ('public.organizations.organizations_select'),
           ('public.profiles.profiles_update_own'),
           ('public.user_legal_acceptances.user_legal_acceptances_select_own'),
           ('storage.objects.org_logos_select')$$,
  'r: rol kapısı taşımayan politikalar tam bu 7 politikadır');

select is(
  (select count(*)::int from pg_policies
    where schemaname in ('public', 'storage')
      and coalesce(qual, '') || coalesce(with_check, '') ~ '''(teacher|parent|accounting)'''),
  0, 'r: hiçbir politika ifadesi teacher, parent ya da accounting sabiti taşımaz');

select results_eq(
  $$select p.proname::text collate "default"
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and has_function_privilege('authenticated', p.oid, 'execute')
       and regexp_replace(pg_get_functiondef(p.oid), '--[^\n]*', '', 'g') !~ 'role_can\('
       and regexp_replace(pg_get_functiondef(p.oid), '--[^\n]*', '', 'g') !~ '''owner'''
     order by 1$$,
  $$values ('cari_egitim_yili'::text), ('check_guardian_invariants'), ('create_default_alert_config'),
           ('create_default_location'), ('current_org_ids'), ('current_role'), ('devamsizlik_sayisi'),
           ('ef_rol_baglami'), ('egitim_yili'), ('hukuki_onay_ver'), ('on_class_soft_delete'),
           ('protect_last_active_location'), ('request_ip'), ('set_location_id_default'),
           ('set_updated_at'), ('sync_class_membership_trg'), ('yol_cocuk_org_uyumlu')$$,
  'r: authenticated rolünün çağırabildiği, rol kapısı taşımayan işlevler tam bu 17 işlevdir');

select throws_ok(
  $$insert into public.organization_members (organization_id, user_id, role, status)
    values ('14700000-0000-0000-0000-00000000000b','c1470000-0000-0000-0000-000000000001','muhasebe','active')$$,
  '23514', null, 'r: tanımsız rol değeri (muhasebe) organization_members_role_check kısıtına takılır');

set local role authenticated;
select pg_temp.y5_jwt('c1470000-0000-0000-0000-000000000001');

select is((select count(*)::int from public.current_location_ids('14700000-0000-0000-0000-00000000000a')), 0,
  'r: veli için current_location_ids(A) boş döner');
select is(coalesce((select (active_children + class_count + staff_count)::int from public.v_dashboard_stats
                     where organization_id = '14700000-0000-0000-0000-00000000000a'), 0), 0,
  'r: veli v_dashboard_stats üzerinden A okulunun sayılarını göremez');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('d1470000-0000-0000-0000-000000000001');

select is(coalesce((select (active_children + class_count + staff_count)::int from public.v_dashboard_stats
                     where organization_id = '14700000-0000-0000-0000-00000000000a'), 0), 0,
  'r: öğretmen v_dashboard_stats üzerinden A okulunun sayılarını göremez');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('e1470000-0000-0000-0000-000000000001');

select is(coalesce((select (active_children + class_count + staff_count)::int from public.v_dashboard_stats
                     where organization_id = '14700000-0000-0000-0000-00000000000a'), 0), 0,
  'r: muhasebe v_dashboard_stats üzerinden A okulunun sayılarını göremez');

reset role;

set local role authenticated;
select pg_temp.y5_jwt('a1470000-0000-0000-0000-000000000001');

select cmp_ok(coalesce((select (active_children + class_count + staff_count)::int from public.v_dashboard_stats
                         where organization_id = '14700000-0000-0000-0000-00000000000a'), 0), '>', 0,
  'r: A kurucusu v_dashboard_stats üzerinden A okulunun sayılarını görür (olumlu eş)');

reset role;

select * from finish();
rollback;
