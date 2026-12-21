begin;
create extension if not exists pgtap with schema extensions;
select plan(80); -- Y3-4a: 130→129 — mfa_aal2_kapisi varlık iddiası (#116) düştü: politika katmanı söküldü · Y4-10: 129→114 — bulletin_reads düştü, onu sınayan 15 iddia kalktı (4, 28, 31, 34, 39, 71, 79, 84, 88, 101–103, 112, 124, 127); numaralar yeniden yazılmaz · Y5-2: 114→100 — veli dalı ve guardian_sees_class_on düştü; olumlu veli iddiaları (56, 57, 59, 65, 67, 68, 72, 94, 129) ile işlevi doğrudan çağıran / ACL'ini ölçen iddialar (58, 62, 63, 64, 115) kalktı; olumsuz veli iddiaları durur · Y5-3: 100→100 — öğretmen dalı düştü; öğretmenin olumlu görme iddiaları (75, 77, 78, 80, 81, 122) olumsuza çevrildi · Y5-4: 100→100 — kampüs–hesap eşlemesi kalktı; adminL1'in L2 olumsuzları (118, 123, 125) "görür"e çevrildi · Y5-4b: 100→80 — rol dışı üyelik süpürmesi: teacher / veli üyelikleri ile onlarla koşan 20 iddia (55, 60, 61, 66, 69, 70, 73-78, 80, 81, 91-93, 121, 122, 130) silindi; yazma kilidi iddiaları (95-109) parentB60 kimlik satırı kalkınca ownerB60 bağlamında koşar (beklenen 42501 aynı); teacherA60 hesabı bülten / fotoğraf yazarı olarak üyeliksiz durur

-- G23 Faz 2 — bülten şeması: daily_bulletins (Katman A) + bulletin_child_
-- notes/bulletin_photos (Katman B) + bulletin_settings +
-- guardian_sees_class_on() DEFINER yardımcısı (Y5-2'de veli dalıyla
-- birlikte düştü) + 3-dallı RLS'ler + özel
-- bulletin-photos bucket'ı. Kaynak: G23 Faz 2 görev kartı (Opus) §6.8.
-- İskelet: 57_vasi_veli.sql başlık yorumu ve Kurulum bölümü (iki-org fikstürü, begin;…rollback;,
-- plan(N)), 55_driver_rpc.sql (ACL/kilit negatifi kalıbı), 59_class_
-- memberships.sql (Yapı bölümü sorgu biçimi + K4 sigorta kalıbı AYNEN).
--
-- ⚠ K4 anti-pattern (Faz 1'in yaşadığı tuzak): children INSERT'leri
-- sync_class_membership_trg yüzünden OTOMATİK açık üyelik doğurur
-- (started_on = İstanbul-bugün). Tarih-aralığı senaryoları (ChildRange/
-- ChildNakil/ChildMain) bu satırları AÇIKÇA update'ler — fikstürün
-- varsayılanına GÜVENİLMEZ. Her sayım org-scoped (`where organization_id
-- in (<A60>,<B60>)`).
--
-- Fikstür: org A60 (owner) + org B60 (owner, çapraz-kiracı hedefi). Y5-4b:
-- teacher ve veli üyelikleri kalktı; teacherA60 hesabı (bbbbbb60) bülten ve
-- fotoğrafların created_by / uploaded_by değeri olarak üyeliksiz durur;
-- guardians / child_guardians satırları çocuk fikstürünün parçası olarak
-- durur (hesaba bağlı değiller). 4 sınıf (SinifA60_1/2/3 + SinifB60_1)
-- + 6 çocuk (5 org A60, her biri TEK bir senaryonun hedefi + 1 org B60).
--
-- Senaryo sırası: fikstür → sigorta#0 → Yapı → bucket → üyelik update'leri
-- → sigorta#1 → bülten batch'i → kısıt negatifleri/lives_ok → sigorta#2
-- → nakil transferi → sigorta#3 → not/foto/ayar fikstürü → [veli
-- JWT'si: taslak-görünmez] → postgres: yayımla → [authenticated: BÜYÜK
-- blok — tüm RLS/izolasyon/yazma-kilidi] → postgres: ACL negatifleri.
--
-- G26 (2026-08-16): dosyanın SONUNA iki-lokasyonlu bölüm eklendi — L2
-- lokasyonu + L2 sınıfı + L1'e atanmış admin. Bültenlerin lokasyon
-- daraltmasının RLS düzeyindeki İLK negatif kanıtı buradadır (önceki
-- fikstür tek lokasyonluydu; lokasyon negatifleri yalnız 61'de RPC
-- seviyesindeydi). Yeni bölüm mevcut 116 assert'in ARDINA eklenmiştir —
-- üstteki hiçbir senaryonun bağlamını değiştirmez.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa60-0000-0000-0000-000000000001','authenticated','authenticated','owner-a60@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb60-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a60@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd60-0000-0000-0000-000000000001','authenticated','authenticated','owner-b60@test.local', now());

insert into organizations (id, name, slug) values
  ('60101010-1010-1010-1010-101010101011','Okul A60','okul-a60-test'),
  ('60101010-1010-1010-1010-101010101012','Okul B60','okul-b60-test');

insert into organization_members (organization_id, user_id, role) values
  ('60101010-1010-1010-1010-101010101011','aaaaaa60-0000-0000-0000-000000000001','owner'),
  ('60101010-1010-1010-1010-101010101012','dddddd60-0000-0000-0000-000000000001','owner');

-- Her iki org tek-lokasyonlu (org_default_location trigger'ı "Merkez"i
-- otomatik açar) — kurucu ve yönetici current_location_ids'te TÜM
-- lokasyonları görür (Y5-4: kampüs–hesap eşlemesi ve otomatik atama
-- tetikleyicisi kalktı).

insert into classes (id, organization_id, name, academic_year) values
  ('60201000-0000-0000-0000-000000000001','60101010-1010-1010-1010-101010101011','SinifA60_1','2026-2027'),
  ('60201000-0000-0000-0000-000000000002','60101010-1010-1010-1010-101010101011','SinifA60_2','2026-2027'),
  ('60201000-0000-0000-0000-000000000003','60101010-1010-1010-1010-101010101011','SinifA60_3','2026-2027'),
  ('60201000-0000-0000-0000-000000000004','60101010-1010-1010-1010-101010101012','SinifB60_1','2026-2027');

-- Çocuklar — her biri TEK bir senaryonun hedefi. class_id DOLU olanlar
-- INSERT anında sync_class_membership_trg'yi tetikler ve otomatik açık
-- üyelik doğurur (fikstür-sigorta bunu doğrular).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('60401000-0000-0000-0000-000000000001','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','Cocuk60','Main','2022-01-01'),      -- ChildMain: acik-uyelik + toggle
  ('60401000-0000-0000-0000-000000000002','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000003','Cocuk60','Range','2022-01-02'),     -- ChildRange: sinirli aralik
  ('60401000-0000-0000-0000-000000000003','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','Cocuk60','Nakil','2022-01-03'),     -- ChildNakil: nakil senaryosu
  ('60401000-0000-0000-0000-000000000004','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','Cocuk60','ContrastA','2022-01-04'), -- ChildContrastA: karsit-cocuk notu (sahibi)
  ('60401000-0000-0000-0000-000000000005','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','Cocuk60','ContrastB','2022-01-05'); -- ChildContrastB: karsit-cocuk notu (baska veli)

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('60401000-0000-0000-0000-000000000021','60101010-1010-1010-1010-101010101012','60201000-0000-0000-0000-000000000004','Cocuk60','OrgB','2022-01-21');

insert into guardians (id, organization_id, full_name, phone) values
  ('60501000-0000-0000-0000-000000000001','60101010-1010-1010-1010-101010101011','Veli60 A','05600000001'),
  ('60501000-0000-0000-0000-000000000002','60101010-1010-1010-1010-101010101011','Veli60 B','05600000002'),
  ('60501000-0000-0000-0000-000000000003','60101010-1010-1010-1010-101010101012','Veli60 B60','05600000003'),
  ('60501000-0000-0000-0000-000000000004','60101010-1010-1010-1010-101010101011','Veli60 Nakil','05600000004');

-- ÖNEMLİ (K4 dersi — çapraz-kontaminasyon tuzağı): ChildNakil'e ATANMIŞ
-- GUARDIAN AYRI tutulur (parentA60_3, TEK başına ChildNakil'in velisi).
-- parentA60'a bağlansaydı, ChildMain'in SinifA60_1'deki AÇIK (ended_on=null,
-- started_on=T-30) üyeliği "nakil-sonrası eski sınıf bülteni GÖRÜNMEZ"
-- negatif testini SAHTE-YEŞİL yapardı (guardian_sees_class_on — Y5-2'de
-- silindi — OR mantığıyla ChildMain üzerinden true dönerdi) — nakil testinin
-- GERÇEKTEN ChildNakil'in KENDİ üyelik kapanışını ölçmesi için ayrı veli
-- ŞART'tı. Veli nakil negatifi (66) Y5-4b'de kalktı; ayrı veli satırı
-- fikstürde durur.
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact) values
  ('60101010-1010-1010-1010-101010101011','60401000-0000-0000-0000-000000000001','60501000-0000-0000-0000-000000000001','anne',true,true,true),  -- parentA60 -> ChildMain
  ('60101010-1010-1010-1010-101010101011','60401000-0000-0000-0000-000000000002','60501000-0000-0000-0000-000000000001','anne',true,true,true),  -- parentA60 -> ChildRange
  ('60101010-1010-1010-1010-101010101011','60401000-0000-0000-0000-000000000003','60501000-0000-0000-0000-000000000004','anne',true,true,true),  -- parentA60_3 -> ChildNakil (AYRI veli, yukaridaki not)
  ('60101010-1010-1010-1010-101010101011','60401000-0000-0000-0000-000000000004','60501000-0000-0000-0000-000000000001','anne',true,true,true),  -- parentA60 -> ChildContrastA
  ('60101010-1010-1010-1010-101010101011','60401000-0000-0000-0000-000000000005','60501000-0000-0000-0000-000000000002','anne',true,true,true),  -- parentA60_2 -> ChildContrastB
  ('60101010-1010-1010-1010-101010101012','60401000-0000-0000-0000-000000000021','60501000-0000-0000-0000-000000000003','anne',true,true,true);  -- parentB60 -> ChildB60OrgB

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 anti-pattern gereği).
-- 5 org-A çocuğu + 1 org-B çocuğu = 6 (hepsi class_id dolu, trigger ile doğdu).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('60101010-1010-1010-1010-101010101011','60101010-1010-1010-1010-101010101012')$$,
  array[6], 'sigorta#0: fikstur sonrasi class_memberships satir sayisi 6 (5 org-A + 1 org-B, trigger ile dogdu)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','daily_bulletins','daily_bulletins tablosu var'); -- 2
select has_table('public','bulletin_child_notes','bulletin_child_notes tablosu var'); -- 3
select has_table('public','bulletin_settings','bulletin_settings tablosu var'); -- 5
select has_table('public','bulletin_photos','bulletin_photos tablosu var'); -- 6

select has_column('public','daily_bulletins','organization_id','daily_bulletins.organization_id kolonu var'); -- 7
select has_column('public','daily_bulletins','id','daily_bulletins.id kolonu var'); -- 8
select has_column('public','daily_bulletins','location_id','daily_bulletins.location_id kolonu var'); -- 9
select has_column('public','daily_bulletins','class_id','daily_bulletins.class_id kolonu var'); -- 10
select has_column('public','daily_bulletins','created_by','daily_bulletins.created_by kolonu var'); -- 11
select has_column('public','daily_bulletins','bulletin_date','daily_bulletins.bulletin_date kolonu var'); -- 12
select has_column('public','daily_bulletins','status','daily_bulletins.status kolonu var'); -- 13
select has_column('public','daily_bulletins','title','daily_bulletins.title kolonu var'); -- 14
select has_column('public','daily_bulletins','content','daily_bulletins.content kolonu var'); -- 15
select has_column('public','daily_bulletins','published_at','daily_bulletins.published_at kolonu var'); -- 16
select has_column('public','daily_bulletins','created_at','daily_bulletins.created_at kolonu var'); -- 17
select has_column('public','daily_bulletins','updated_at','daily_bulletins.updated_at kolonu var'); -- 18

select ok(
  exists(
    select 1 from pg_constraint c join pg_class t on t.oid = c.conrelid
    where t.relname = 'daily_bulletins' and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%status%draft%published%'
  ),
  'Yapi: daily_bulletins status CHECK (draft|published) var'); -- 19
select ok(
  exists(
    select 1 from pg_constraint c join pg_class t on t.oid = c.conrelid
    where t.relname = 'daily_bulletins' and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%title%'
  ),
  'Yapi: daily_bulletins title uzunluk CHECK i var'); -- 20
select ok(
  exists(select 1 from pg_constraint where conname='daily_bulletins_class_id_bulletin_date_key' and contype='u'),
  'Yapi: daily_bulletins unique (class_id, bulletin_date) var'); -- 21
select ok(
  exists(select 1 from pg_constraint where conname='daily_bulletins_org_id_unique' and contype='u'),
  'Yapi: daily_bulletins_org_id_unique (organization_id, id) var'); -- 22
select ok(
  exists(select 1 from pg_constraint where conname='daily_bulletins_organization_id_location_id_fkey' and contype='f'),
  'Yapi: daily_bulletins bilesik FK (organization_id, location_id) -> locations var'); -- 23
select ok(
  exists(select 1 from pg_constraint where conname='daily_bulletins_organization_id_class_id_fkey' and contype='f'),
  'Yapi: daily_bulletins bilesik FK (organization_id, class_id) -> classes var'); -- 24
select ok(
  exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
          where c.relname='daily_bulletins' and t.tgname='set_updated_at'),
  'Yapi: daily_bulletins set_updated_at trigger var'); -- 25
select ok(
  exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
          where c.relname='daily_bulletins' and t.tgname='set_location_default'),
  'Yapi: daily_bulletins set_location_default trigger var'); -- 26

select hasnt_column('public','bulletin_child_notes','location_id','Yapi (Katman B): bulletin_child_notes location_id kolonu YOK'); -- 27
select hasnt_column('public','bulletin_photos','location_id','Yapi (Katman B): bulletin_photos location_id kolonu YOK'); -- 29
select ok(
  not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
              where c.relname='bulletin_child_notes' and t.tgname='set_location_default'),
  'Yapi (Katman B): bulletin_child_notes set_location_default trigger YOK'); -- 30
select ok(
  not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
              where c.relname='bulletin_photos' and t.tgname='set_location_default'),
  'Yapi (Katman B): bulletin_photos set_location_default trigger YOK'); -- 32

select ok(
  exists(select 1 from pg_constraint c join pg_class t on t.oid=c.conrelid
          where t.relname='bulletin_photos' and c.contype='u'
            and pg_get_constraintdef(c.oid) ilike '%storage_path%'),
  'Yapi: bulletin_photos.storage_path unique var'); -- 33
select ok(
  exists(select 1 from pg_constraint c join pg_class t on t.oid=c.conrelid
          where t.relname='bulletin_child_notes' and c.contype='u'
            and pg_get_constraintdef(c.oid) ilike '%bulletin_id%' and pg_get_constraintdef(c.oid) ilike '%child_id%'),
  'Yapi: bulletin_child_notes unique (bulletin_id, child_id) var'); -- 35

select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and table_name='bulletin_settings'
       and column_name in ('bolum_etkinlikler','bolum_beslenme','bolum_uyku','bolum_ruh_hali','bolum_yarin_notlari','bolum_fotograflar')
       and column_default ilike 'true%'$$,
  array[6], 'Yapi: bulletin_settings altı boolean kolonu default true'); -- 36

select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='daily_bulletins'), true, 'daily_bulletins RLS acik'); -- 37
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='bulletin_child_notes'), true, 'bulletin_child_notes RLS acik'); -- 38
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='bulletin_settings'), true, 'bulletin_settings RLS acik'); -- 40
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='bulletin_photos'), true, 'bulletin_photos RLS acik'); -- 41

-- G25 Faz 2 — `permissive='PERMISSIVE'` filtresi EKLENDİ; gerekçe (tarihçe)
-- 57_vasi_veli.sql #27 ile AYNI (restrictive mfa_aal2_kapisi `for all` politikası, silindi (Y3-4a),
-- cmd='ALL' ile bu sayıma giriyordu). Niyet DEĞİŞMEDİ; filtre kalır.
select results_eq(
  $$select count(*)::int from pg_policies
     where schemaname='public'
       and tablename in ('daily_bulletins','bulletin_child_notes','bulletin_settings','bulletin_photos')
       and cmd <> 'SELECT'
       and permissive='PERMISSIVE'$$,
  array[0], 'Yapi: dort tabloda da INSERT/UPDATE/DELETE permissive policy si HIC yok'); -- 42

-- ════════════════════════════════════════════════════════════════════
-- Bucket.
-- ════════════════════════════════════════════════════════════════════
select ok(
  exists(select 1 from storage.buckets where id='bulletin-photos'),
  'Bucket: bulletin-photos satiri var'); -- 43
select is(
  (select public from storage.buckets where id='bulletin-photos'), false,
  'Bucket: bulletin-photos public=false'); -- 44
select is(
  (select file_size_limit from storage.buckets where id='bulletin-photos'), 10485760::bigint,
  'Bucket: bulletin-photos file_size_limit=10485760'); -- 45
select is_empty(
  $$select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname ilike '%bulletin%'$$,
  'Bucket: storage.objects uzerinde adi "bulletin" gecen hicbir policy yok'); -- 46

-- ════════════════════════════════════════════════════════════════════
-- Üyelik tarih-aralığı update'leri (K4 — fikstürün trigger-doğumlu
-- bugün-başlangıcına GÜVENME, AÇIKÇA update'lenir).
-- ════════════════════════════════════════════════════════════════════

-- ChildMain: açık üyelik, started_on geriye çekilir (T-30) — toggle/açık-
-- üyelik testlerinin tümü [T-30, açık] aralığına düşsün diye.
update class_memberships set started_on = (now() at time zone 'Europe/Istanbul')::date - 30
  where child_id = '60401000-0000-0000-0000-000000000001' and ended_on is null;

-- ChildRange: sınırlı aralık [T-20, T-5].
update class_memberships
   set started_on = (now() at time zone 'Europe/Istanbul')::date - 20,
       ended_on   = (now() at time zone 'Europe/Istanbul')::date - 5
  where child_id = '60401000-0000-0000-0000-000000000002' and ended_on is null;

-- ChildNakil: açık üyelik, started_on geriye çekilir (T-30) — nakil ÖNCESİ
-- eski sınıf tarihçesinin T-10 gibi geçmiş tarihleri kapsaması için.
update class_memberships set started_on = (now() at time zone 'Europe/Istanbul')::date - 30
  where child_id = '60401000-0000-0000-0000-000000000003' and ended_on is null;

select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('60101010-1010-1010-1010-101010101011','60101010-1010-1010-1010-101010101012')$$,
  array[6], 'sigorta#1: uyelik update lerinden sonra satir sayisi HALA 6 (degismedi)'); -- 47

-- ════════════════════════════════════════════════════════════════════
-- daily_bulletins fikstürü (12 satır — 13.sü aşağıda lives_ok ile).
-- created_by: org A60 satırları teacherA60, org B60 satırı ownerB60.
-- ════════════════════════════════════════════════════════════════════
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('60701000-0000-0000-0000-000000000001','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 1,'draft','Toggle Bulten'),
  ('60701000-0000-0000-0000-000000000002','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date,'published','Bugun Bulten'),
  ('60701000-0000-0000-0000-000000000003','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 3,'draft','Ogretmen Taslak'),
  ('60701000-0000-0000-0000-000000000004','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 7,'draft','Not Taslak'),
  ('60701000-0000-0000-0000-000000000005','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 10,'published','Nakil Eski'),
  ('60701000-0000-0000-0000-000000000006','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date + 10,'published','Nakil Eski Gelecek'),
  ('60701000-0000-0000-0000-000000000011','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000002','aaaaaa60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 5,'published','Baska Sinif'),
  ('60701000-0000-0000-0000-000000000012','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000002','aaaaaa60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date,'published','Nakil Yeni'),
  ('60701000-0000-0000-0000-000000000021','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000003','aaaaaa60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 10,'published','Aralik Ici'),
  ('60701000-0000-0000-0000-000000000022','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000003','aaaaaa60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 25,'published','Aralik Once'),
  ('60701000-0000-0000-0000-000000000023','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000003','aaaaaa60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 2,'published','Aralik Sonra'),
  ('60701000-0000-0000-0000-000000000031','60101010-1010-1010-1010-101010101012','60201000-0000-0000-0000-000000000004','dddddd60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date,'published','Okul B60 Bulten');

-- ════════════════════════════════════════════════════════════════════
-- Kısıt negatifleri (postgres rolünde) + lives_ok (13. satır).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into daily_bulletins (organization_id, class_id, created_by, bulletin_date, title)
    values ('60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001',
            'bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 3,'Cakisma')$$,
  '23505', null, 'kisit: ayni (class_id, bulletin_date) icin ikinci INSERT reddedilir (unique ihlali)'); -- 48

select lives_ok(
  $$insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, title)
    values ('60701000-0000-0000-0000-000000000007','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001',
            'bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 6,'Lives Ok Bulten')$$,
  'ayni sinif FARKLI tarih: unique fazla kisitlamiyor (lives_ok)'); -- 49

select throws_ok(
  $$insert into daily_bulletins (organization_id, class_id, created_by, bulletin_date, title)
    values ('60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001',
            'bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 40,'   ')$$,
  '23514', null, 'kisit: bos (trim sonrasi) title CHECK ihlaliyle reddedilir'); -- 50

select throws_ok(
  format($$insert into daily_bulletins (organization_id, class_id, created_by, bulletin_date, title)
    values ('60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001',
            'bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 41,'%s')$$, repeat('a', 121)),
  '23514', null, 'kisit: 121 karakter title CHECK ihlaliyle reddedilir'); -- 51

select throws_ok(
  $$insert into daily_bulletins (organization_id, class_id, created_by, bulletin_date, title, status)
    values ('60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001',
            'bbbbbb60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 42,'Gecersiz Durum','taslak')$$,
  '23514', null, 'kisit: gecersiz status (taslak) CHECK ihlaliyle reddedilir'); -- 52

select results_eq(
  $$select count(*)::int from daily_bulletins
     where organization_id in ('60101010-1010-1010-1010-101010101011','60101010-1010-1010-1010-101010101012')$$,
  array[13], 'sigorta#2: bulten insert lerinden sonra daily_bulletins satir sayisi 13'); -- 53

-- ════════════════════════════════════════════════════════════════════
-- Nakil senaryosu — ChildNakil SinifA60_1'den SinifA60_2'ye taşınır.
-- ════════════════════════════════════════════════════════════════════
update children set class_id = '60201000-0000-0000-0000-000000000002'
  where id = '60401000-0000-0000-0000-000000000003';

select results_eq(
  $$select count(*)::int from class_memberships
     where organization_id in ('60101010-1010-1010-1010-101010101011','60101010-1010-1010-1010-101010101012')$$,
  array[7], 'sigorta#3: nakil sonrasi class_memberships satir sayisi 7 (kapat+ac cifti +1)'); -- 54

-- ════════════════════════════════════════════════════════════════════
-- bulletin_child_notes / bulletin_photos / bulletin_settings fikstürü (postgres rolü).
-- ════════════════════════════════════════════════════════════════════
insert into bulletin_child_notes (organization_id, bulletin_id, child_id, note) values
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000002','60401000-0000-0000-0000-000000000004','Not A - iyi bir gundu'),
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000002','60401000-0000-0000-0000-000000000005','Not B - iyi bir gundu'),
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000004','60401000-0000-0000-0000-000000000004','Taslak not - henuz yayimlanmadi'),
  ('60101010-1010-1010-1010-101010101012','60701000-0000-0000-0000-000000000031','60401000-0000-0000-0000-000000000021','Not B60');

insert into bulletin_photos (organization_id, bulletin_id, storage_path, uploaded_by) values
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000002','60101010-1010-1010-1010-101010101011/sinifa60-1/photo1.jpg','bbbbbb60-0000-0000-0000-000000000001'),
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000004','60101010-1010-1010-1010-101010101011/sinifa60-1/photo3.jpg','bbbbbb60-0000-0000-0000-000000000001'),
  ('60101010-1010-1010-1010-101010101012','60701000-0000-0000-0000-000000000031','60101010-1010-1010-1010-101010101012/sinifb60-1/photob60.jpg','dddddd60-0000-0000-0000-000000000001');

insert into bulletin_settings (organization_id) values
  ('60101010-1010-1010-1010-101010101011'),
  ('60101010-1010-1010-1010-101010101012');

-- ════════════════════════════════════════════════════════════════════
-- Faz A — Y5-4b: (55) parentA60 "taslak-veliye-asla" olumsuzu silindi.
-- ════════════════════════════════════════════════════════════════════

-- postgres: BulletinToggle'ı yayımla (Faz 3'ün save/publish RPC'sini
-- SİMÜLE eder — bu migration'da RPC yok, doğrudan UPDATE).
update daily_bulletins set status='published', published_at=now()
  where id='60701000-0000-0000-0000-000000000001';

-- ════════════════════════════════════════════════════════════════════
-- Faz B (authenticated) — BÜYÜK BLOK: tüm RLS/izolasyon/yazma-kilidi.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

-- Y5-4b: veli olumsuzları (60, 61 üyelik aralığı · 66 nakil · 69, 70
-- karşıt-çocuk notu · 73 fotoğraf · 74 ayarlar) ve teacherA60 olumsuzları
-- (75-78, 80, 81) rol dışı üyeliklerle birlikte silindi.

-- ownerA60: org-A tümü (durum-bağımsız staff dalı) + izolasyon pozitifi.
select set_config('request.jwt.claims','{"sub":"aaaaaa60-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from daily_bulletins$$,
  array[12], 'izolasyon (pozitif kontrol): ownerA60 org-A nin TUM bultenlerini (12) gorur'); -- 82
select results_eq(
  $$select count(*)::int from bulletin_child_notes$$,
  array[3], 'izolasyon (pozitif kontrol): ownerA60 org-A nin TUM notlarini (3) gorur'); -- 83
select results_eq(
  $$select count(*)::int from bulletin_photos$$,
  array[2], 'izolasyon (pozitif kontrol): ownerA60 org-A nin TUM fotograflarini (2) gorur'); -- 85

-- ownerB60: iki-org NEGATİF izolasyon.
select set_config('request.jwt.claims','{"sub":"dddddd60-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from daily_bulletins$$,
  array[1], 'izolasyon (negatif): ownerB60 org-A nin bultenlerini GOREMEZ (yalniz kendi 1 bulteni)'); -- 86
select results_eq(
  $$select count(*)::int from bulletin_child_notes$$,
  array[1], 'izolasyon (negatif): ownerB60 org-A nin notlarini GOREMEZ (yalniz kendi 1 notu)'); -- 87
select results_eq(
  $$select count(*)::int from bulletin_photos$$,
  array[1], 'izolasyon (negatif): ownerB60 org-A nin fotograflarini GOREMEZ (yalniz kendi 1 i)'); -- 89
select results_eq(
  $$select count(*)::int from bulletin_settings$$,
  array[1], 'izolasyon (negatif): ownerB60 org-A nin ayarlarini GOREMEZ (yalniz kendi 1 i)'); -- 90

-- Y5-4b: (91-93) parentB60 çapraz-kiracı olumsuzları silindi (F5: aynı üç
-- tabloyu ownerB60 ile ölçen eşleri (86, 87, 89) yukarıda durur).

-- Y5-2: (94) "parentB60 KENDİ org-B bültenini görür" pozitif çapası veli
-- dalıyla birlikte kalktı (veli artık hiçbir bülteni görmez).

-- Yazma kilidi — dört tabloda da yazma policy'si yok, tablo grant'ı yalnız
-- SELECT. Herhangi bir authenticated kullanici yeter; Y5-4b'den beri
-- ownerB60 baglaminda (parentB60 kimlik satiri kalkti).
select throws_ok(
  $$insert into daily_bulletins (organization_id, class_id, created_by, bulletin_date, title)
    values ('60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000001','aaaaaa60-0000-0000-0000-000000000001',current_date,'X')$$,
  '42501', null, 'yazma kilidi: authenticated daily_bulletins a INSERT edemez'); -- 95
select throws_ok(
  $$update daily_bulletins set title='X' where id='60701000-0000-0000-0000-000000000002'$$,
  '42501', null, 'yazma kilidi: authenticated daily_bulletins i UPDATE edemez'); -- 96
select throws_ok(
  $$delete from daily_bulletins where id='60701000-0000-0000-0000-000000000002'$$,
  '42501', null, 'yazma kilidi: authenticated daily_bulletins tan DELETE edemez'); -- 97
select throws_ok(
  $$insert into bulletin_child_notes (organization_id, bulletin_id, child_id, note)
    values ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000002','60401000-0000-0000-0000-000000000004','X')$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_child_notes a INSERT edemez'); -- 98
select throws_ok(
  $$update bulletin_child_notes set note='X' where bulletin_id='60701000-0000-0000-0000-000000000002'$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_child_notes i UPDATE edemez'); -- 99
select throws_ok(
  $$delete from bulletin_child_notes where bulletin_id='60701000-0000-0000-0000-000000000002'$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_child_notes tan DELETE edemez'); -- 100
select throws_ok(
  $$insert into bulletin_settings (organization_id) values ('60101010-1010-1010-1010-101010101011')$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_settings a INSERT edemez'); -- 104
select throws_ok(
  $$update bulletin_settings set bolum_uyku=false where organization_id='60101010-1010-1010-1010-101010101011'$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_settings i UPDATE edemez'); -- 105
select throws_ok(
  $$delete from bulletin_settings where organization_id='60101010-1010-1010-1010-101010101011'$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_settings tan DELETE edemez'); -- 106
select throws_ok(
  $$insert into bulletin_photos (organization_id, bulletin_id, storage_path)
    values ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000002','x/y/z.jpg')$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_photos a INSERT edemez'); -- 107
select throws_ok(
  $$update bulletin_photos set storage_path='x/y/z2.jpg' where bulletin_id='60701000-0000-0000-0000-000000000002'$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_photos i UPDATE edemez'); -- 108
select throws_ok(
  $$delete from bulletin_photos where bulletin_id='60701000-0000-0000-0000-000000000002'$$,
  '42501', null, 'yazma kilidi: authenticated bulletin_photos tan DELETE edemez'); -- 109

reset role;

-- ════════════════════════════════════════════════════════════════════
-- ACL — anon negatifleri (postgres rolünde; has_*_privilege çağırılan rolü
-- parametre olarak alır, oturum rolünden bağımsızdır).
-- ════════════════════════════════════════════════════════════════════
select is(has_table_privilege('anon','daily_bulletins','select'), false, 'ACL: anon daily_bulletins a SELECT dahi yapamaz'); -- 110
select is(has_table_privilege('anon','bulletin_child_notes','select'), false, 'ACL: anon bulletin_child_notes a SELECT dahi yapamaz'); -- 111
select is(has_table_privilege('anon','bulletin_settings','select'), false, 'ACL: anon bulletin_settings a SELECT dahi yapamaz'); -- 113
select is(has_table_privilege('anon','bulletin_photos','select'), false, 'ACL: anon bulletin_photos a SELECT dahi yapamaz'); -- 114
-- Y5-2: (115) guardian_sees_class_on ACL iddiası işlevle birlikte kalktı.

-- (116) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- G26 — iki-lokasyonlu RLS negatifleri (lokasyon daraltmasının RLS
-- düzeyinde İLK kanıtı). 61_bulletins_rpc.sql:39-45,57-59 fikstür kalıbı.
-- ════════════════════════════════════════════════════════════════════
reset role;

-- İkinci lokasyon (L2) — org A60'a. L1'in id'si fikstürde açıkça
-- verilmemişti (org_default_location trigger'ı açtı) — aşağıda L1'e HER
-- YERDE "L2 dışındaki tek lokasyon" sorgusuyla erişilir, sabit UUID
-- varsayılmaz.
insert into locations (id, organization_id, name) values
  ('60601000-0000-0000-0000-000000000002','60101010-1010-1010-1010-101010101011','Kampus 2 A60');

-- L2'de bir sınıf (location_id açıkça verilir — org artık çok lokasyonlu,
-- set_location_id_default'ın 3. dalı [tek-lokasyon varsayımı] devreye girmez).
insert into classes (id, organization_id, name, academic_year, location_id) values
  ('60201000-0000-0000-0000-000000000009','60101010-1010-1010-1010-101010101011','SinifA60_L2','2026-2027','60601000-0000-0000-0000-000000000002');

-- L2 sınıfında bir çocuk — sync_class_membership_trg bugün-başlayan açık
-- üyeliği otomatik doğurur (aşağıdaki veli muafiyeti asserti buna dayanır).
-- location_id yazılmaz — trigger sınıftan türetir (set_location_id_default
-- 2. dal, 20260812100000:117-122).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('60401000-0000-0000-0000-000000000009','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000009','Cocuk60','L2','2022-01-09');

-- adminL1 (ffffff60) — adı tarihseldir; Y5-4'ten beri yönetici okulun BÜTÜN
-- kampüslerini görür (kampüs–hesap eşlemesi kalktı, satır yazılmaz).
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','ffffff60-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-a60@test.local', now());
insert into organization_members (organization_id, user_id, role) values
  ('60101010-1010-1010-1010-101010101011','ffffff60-0000-0000-0000-000000000001','admin');

-- L2'de yayınlanmış bir bülten — location_id trigger'la sınıftan türer
-- (-> L2). Tarih bugün: veli üyeliği bugün başlıyor.
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('60701000-0000-0000-0000-000000000009','60101010-1010-1010-1010-101010101011','60201000-0000-0000-0000-000000000009','aaaaaa60-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date,'published','L2 Bulten');

-- L2 çocuğunun velisi (Y5-4b: veli hesabı ve üyeliği kalktı; guardians
-- satırı çocuk fikstürünün parçası olarak durur).
insert into guardians (id, organization_id, full_name, phone) values
  ('60501000-0000-0000-0000-000000000009','60101010-1010-1010-1010-101010101011','Veli60 L2','05600000009');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact) values
  ('60101010-1010-1010-1010-101010101011','60401000-0000-0000-0000-000000000009','60501000-0000-0000-0000-000000000009','anne',true,true,true);

-- Katman B türev satırları (L2 bülteni için birer tane).
insert into bulletin_child_notes (organization_id, bulletin_id, child_id, note) values
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000009','60401000-0000-0000-0000-000000000009','L2 not');
insert into bulletin_photos (organization_id, bulletin_id, storage_path, uploaded_by) values
  ('60101010-1010-1010-1010-101010101011','60701000-0000-0000-0000-000000000009','60101010-1010-1010-1010-101010101011/sinifa60-l2/photo_l2.jpg','aaaaaa60-0000-0000-0000-000000000001');

-- Fikstür sigortası (K4 — ZORUNLU).
select results_eq(
  $$select count(*)::int from daily_bulletins
     where organization_id='60101010-1010-1010-1010-101010101011' and location_id='60601000-0000-0000-0000-000000000002'$$,
  array[1], 'sigorta: L2 lokasyonunda tam 1 bulten var'); -- 117

-- ════════════════════════════════════════════════════════════════════
-- G26 — assert'ler (authenticated rolü, RLS aktif).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

-- A) daily_bulletins — Y5-4: adminL1 okulun öbür kampüsünü de görür + K4 eşi.
select set_config('request.jwt.claims','{"sub":"ffffff60-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from daily_bulletins where id='60701000-0000-0000-0000-000000000009'$$,
  array[1], 'Y5-4 kampus: admin okulun obur kampusundeki (L2) bulteni GORUR'); -- 118
select results_eq(
  $$select count(*)::int from daily_bulletins where id='60701000-0000-0000-0000-000000000002'$$,
  array[1], 'lokasyon izolasyonu (pozitif es): L1 e atanmis admin, L1 deki yayinlanmis bulteni GORUR'); -- 119

-- POZİTİF karşıt (ownerA60) — current_location_ids kurucuya da TÜM
-- lokasyonları verir.
select set_config('request.jwt.claims','{"sub":"aaaaaa60-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from daily_bulletins where id='60701000-0000-0000-0000-000000000009'$$,
  array[1], 'lokasyon izolasyonu (pozitif karsit): owner TUM lokasyonlari gorur, L2 bultenini de GORUR'); -- 120

-- B) Y5-4b: öğretmen lokasyon olumsuzları (121, 122) silindi.

-- C) Katman B türev görünürlüğü (exists mirası) — adminL1 bağlamında; Y5-4'ten
-- beri L2 satırları da görünür (fikstür: L2 bülteninde 1 not, 1 fotoğraf).
select set_config('request.jwt.claims','{"sub":"ffffff60-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from bulletin_child_notes where bulletin_id='60701000-0000-0000-0000-000000000009'$$,
  array[1], 'Y5-4 kampus (Katman B): adminL1 L2 bulteninin cocuk notunu GORUR'); -- 123
select results_eq(
  $$select count(*)::int from bulletin_photos where bulletin_id='60701000-0000-0000-0000-000000000009'$$,
  array[1], 'Y5-4 kampus (Katman B): adminL1 L2 bulteninin fotografini GORUR'); -- 125
select results_eq(
  $$select count(*)::int from bulletin_child_notes where bulletin_id='60701000-0000-0000-0000-000000000002'$$,
  array[2], 'lokasyon izolasyonu (Katman B pozitif es): adminL1 L1 bulteninin TUM cocuk notlarini (2) gorur'); -- 126
select results_eq(
  $$select count(*)::int from bulletin_photos where bulletin_id='60701000-0000-0000-0000-000000000002'$$,
  array[1], 'lokasyon izolasyonu (Katman B pozitif es): adminL1 L1 bulteninin fotografini (1) gorur'); -- 128

-- D) Y5-2: "veli dalı lokasyondan MUAF" olumlusu (129) veli dalıyla
-- birlikte kalktı. Y5-4b: negatif eşi (130) veli üyeliğiyle birlikte
-- silindi.

reset role;

select * from finish();
rollback;
