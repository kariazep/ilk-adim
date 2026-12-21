-- .claude/araclar/zengin-tohum.sql — yerel demo okulunu (seed.sql) arayüz taraması için
-- zenginleştiren Fable aracı (G113 §2.1 / §9.0). YALNIZ yerel dev DB; `npx -y supabase@2.122.0
-- db reset` geri alır. Proje kodu DEĞİLDİR; CI ve canlıya hiçbir zaman uygulanmaz.
--
-- DOCKER DÖNEMİ ARACI (Y8-7, 2026-12-21): proje Docker'ı ve Supabase komut satırı aracını bıraktı; aşağıdaki kullanım
-- satırı o dönemin kaydıdır ve bugün koşmaz. Dosya gömülü kümeye uyarlanmadı; yeniden gerekirse önce gözden geçirilir.
--
-- Kullanım (depo kökünden):
--   docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
--     < .claude/araclar/zengin-tohum.sql
--
-- Kampüs sabit uuid ile YAZILMAZ (inşaatçı H5): okulun en eski aktif kampüsü alt sorguyla
-- (\gset) çözülür. Tarihler current_date'e GÖRELİDİR — araç hangi gün koşulursa koşulsun
-- "bu ay / geçen ay / gelecek ay" ve "son 10 iş günü" dolu kalır. İçerik 2026-10-19 keşif
-- tohumuyla (scratchpad zengin-seed.sql) aynıdır; iki ek: Elif'in mesaj konuşmasına 120 eski
-- mesaj (G114 C03 "daha eski yükle" yüzeyi) ve Can için karara bağlanmış iki mazeret.
begin;

\set org '''90000000-9999-0000-0000-000000000000'''
\set owner '''90000000-0000-0000-0000-000000000001'''
\set teacher '''90000000-0000-0000-0000-000000000002'''
\set parent '''90000000-0000-0000-0000-000000000003'''

select l.id::text as loc
from locations l
where l.organization_id = :org and l.is_active
order by l.created_at, l.id
limit 1 \gset

-- Cari eğitim yılı (Ağustos kuralı — @shared/onboarding defaultAcademicYear ikizi) ve kura dönemi (cari + 1).
select (t.y)::text || '-' || (t.y + 1)::text as cari_yil,
       (t.y + 1)::text || '-' || (t.y + 2)::text as kura_donemi
from (select case when extract(month from current_date) >= 8
                  then extract(year from current_date)::int
                  else extract(year from current_date)::int - 1 end as y) t \gset

\echo kampüs :loc · cari yıl :cari_yil · kura dönemi :kura_donemi

-- 1) İki yeni sınıf
insert into classes (id, organization_id, name, age_group, capacity, academic_year, shift, location_id) values
  ('90000000-9999-0000-0000-000000000103', :org, 'Menekşe', '4-5 yaş', 18, :'cari_yil', 'sabah', :'loc'::uuid),
  ('90000000-9999-0000-0000-000000000104', :org, 'Yıldızlar', '5-6 yaş', 20, :'cari_yil', 'ogle', :'loc'::uuid)
on conflict (id) do nothing;

-- 2) 25 yeni öğrenci
create temp table yeni_cocuk (ad text, soyad text, dogum date, cins text, sinif text, durum text, veli text, tel text, iliski text) on commit drop;
insert into yeni_cocuk values
  ('Ayşe','Çelik','2022-05-14','female','Papatya','active','Hülya Çelik','0532 111 22 01','anne'),
  ('Mert','Aydın','2022-09-02','male','Papatya','active','Serkan Aydın','0532 111 22 02','baba'),
  ('Defne','Koç','2022-03-21','female','Papatya','active','Burcu Koç','0532 111 22 03','anne'),
  ('Ali','Şahin','2022-11-08','male','Papatya','active','Mehmet Şahin','0532 111 22 04','baba'),
  ('Nehir','Arslan','2023-01-30','female','Papatya','on_leave','Gamze Arslan','0532 111 22 05','anne'),
  ('Ömer','Doğan','2022-07-17','male','Papatya','active','Emine Doğan','0532 111 22 06','anne'),
  ('Ece','Öztürk','2020-10-12','female','Lale','active','Derya Öztürk','0532 111 22 07','anne'),
  ('Yusuf','Kılıç','2021-02-25','male','Lale','active','Murat Kılıç','0532 111 22 08','baba'),
  ('Mira','Yıldız','2020-12-03','female','Lale','active','Pınar Yıldız','0532 111 22 09','anne'),
  ('Kerem','Aksoy','2021-04-19','male','Lale','active','Tolga Aksoy','0532 111 22 10','baba'),
  ('İpek','Güneş','2020-09-27','female','Lale','active','Sibel Güneş','0532 111 22 11','anne'),
  ('Arda','Polat','2021-01-11','male','Lale','active','Hakan Polat','0532 111 22 12','baba'),
  ('Lina','Taş','2021-03-05','female','Lale','active','Melis Taş','0532 111 22 13','anne'),
  ('Asya','Korkmaz','2021-08-14','female','Menekşe','active','Seda Korkmaz','0532 111 22 14','anne'),
  ('Emir','Bulut','2021-10-22','male','Menekşe','active','Barış Bulut','0532 111 22 15','baba'),
  ('Duru','Erdoğan','2021-12-09','female','Menekşe','active','Esra Erdoğan','0532 111 22 16','anne'),
  ('Çınar','Özdemir','2021-06-30','male','Menekşe','active','Cem Özdemir','0532 111 22 17','baba'),
  ('Nil','Kurt','2022-01-18','female','Menekşe','active','Aslı Kurt','0532 111 22 18','anne'),
  ('Ege','Avcı','2021-09-07','male','Menekşe','active','Fatih Avcı','0532 111 22 19','baba'),
  ('Selin','Yalçın','2020-11-15','female','Yıldızlar','active','Nurdan Yalçın','0532 111 22 20','anne'),
  ('Kaan','Uçar','2021-02-02','male','Yıldızlar','active','Onur Uçar','0532 111 22 21','baba'),
  ('Azra','Çetin','2020-08-23','female','Yıldızlar','active','Elif Çetin','0532 111 22 22','anne'),
  ('Alp','Karaca','2021-05-16','male','Yıldızlar','active','Volkan Karaca','0532 111 22 23','baba'),
  ('Maya','Tekin','2020-12-28','female','Yıldızlar','active','Zehra Tekin','0532 111 22 24','anne'),
  ('Rüzgar','Aslan','2021-03-13','male','Yıldızlar','active','Kemal Aslan','0532 111 22 25','baba');

insert into children (organization_id, class_id, first_name, last_name, birth_date, gender, status, location_id)
select :org, c.id, y.ad, y.soyad, y.dogum, y.cins, y.durum, :'loc'::uuid
from yeni_cocuk y join classes c on c.organization_id = :org and c.name = y.sinif
where not exists (select 1 from children k where k.organization_id = :org and k.first_name = y.ad and k.last_name = y.soyad);

-- 3) Veliler + bağ
insert into guardians (organization_id, full_name, phone, email)
select :org, y.veli, y.tel,
       lower(translate(split_part(y.veli,' ',1),'çğıöşüÇĞİÖŞÜ','cgiosuCGIOSU')) || '.' ||
       lower(translate(split_part(y.veli,' ',2),'çğıöşüÇĞİÖŞÜ','cgiosuCGIOSU')) || '@ornek.test'
from yeni_cocuk y
where not exists (select 1 from guardians g where g.organization_id = :org and g.full_name = y.veli);

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact, is_legal_representative)
select :org, k.id, g.id, y.iliski, true, true, true, true
from yeni_cocuk y
join children k on k.organization_id = :org and k.first_name = y.ad and k.last_name = y.soyad
join guardians g on g.organization_id = :org and g.full_name = y.veli
where not exists (select 1 from child_guardians cg where cg.child_id = k.id);

-- 4) Faturalar (Elif hariç tüm aktif öğrenciler): geçen-geçen ay (ödendi/gecikti), geçen ay (karışık), gelecek ay (bekliyor)
with aktif as (
  select k.id, row_number() over (order by k.last_name, k.first_name) as n
  from children k where k.organization_id = :org and k.status = 'active' and k.first_name <> 'Elif'
), plan as (select id from fee_plans where id = '90000000-9999-0000-0000-000000000501'),
vadeler as (
  select (date_trunc('month', current_date) - interval '2 months' + interval '4 days')::date as vade, 1 as sira
  union all select (date_trunc('month', current_date) - interval '1 month' + interval '4 days')::date, 2
  union all select (date_trunc('month', current_date) + interval '1 month' + interval '4 days')::date, 3
)
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status, location_id)
select :org, a.id, (select id from plan), d.vade, 5000.00,
  case
    when d.sira = 1 then case when a.n % 7 = 0 then 'overdue' else 'paid' end
    when d.sira = 2 then case when a.n % 3 = 0 then 'overdue' when a.n % 3 = 1 then 'paid' else 'partial' end
    else 'pending'
  end, :'loc'::uuid
from aktif a cross join vadeler d
where not exists (select 1 from invoices i where i.child_id = a.id and i.due_date = d.vade);

insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by, location_id)
select :org, i.id, case when i.status = 'paid' then i.amount else 2500.00 end, i.due_date - 3,
  case when (extract(day from i.due_date)::int + (('x' || left(replace(i.id::text,'-',''), 4))::bit(16)::int)) % 3 = 0 then 'cash'
       when (('x' || left(replace(i.id::text,'-',''), 4))::bit(16)::int) % 2 = 0 then 'transfer' else 'card' end,
  :teacher, :'loc'::uuid
from invoices i
where i.organization_id = :org and i.status in ('paid','partial')
  and not exists (select 1 from payments p where p.invoice_id = i.id);

-- 5) Duyurular
insert into announcements (organization_id, title, body, audience, class_ids, attachment_urls, published_at, created_by, location_id) values
  (:org, 'Kasım ayı veli toplantısı', 'Kasım ayı veli toplantımız 6 Kasım Cuma günü 17:30''da okulumuzda yapılacaktır. Tüm velilerimizi bekliyoruz.', 'all', '{}', '{}', now() - interval '2 days', :owner, :'loc'::uuid),
  (:org, 'Kış kıyafetleri hatırlatması', 'Havaların soğumasıyla birlikte çocuklarımızın yedek kıyafet torbalarını kışlık kıyafetlerle güncellemenizi rica ederiz.', 'all', '{}', '{}', now() - interval '5 days', :owner, :'loc'::uuid),
  (:org, 'Papatya sınıfı gezi izni', 'Papatya sınıfımız Cuma günü Oyuncak Müzesi''ne gidecektir. İzin formlarını Çarşamba gününe kadar iletmenizi rica ederiz.', 'classes', array['90000000-9999-0000-0000-000000000101'::uuid], '{}', now() - interval '1 day', :owner, :'loc'::uuid),
  (:org, 'Cumhuriyet Bayramı kutlaması', '29 Ekim Cumhuriyet Bayramı kutlamamız bayramdan bir gün önce saat 10:00''da bahçemizde yapılacaktır.', 'all', '{}', '{}', now() - interval '8 days', :owner, :'loc'::uuid),
  (:org, 'Personel toplantısı', 'Aylık personel toplantımız Çarşamba 16:30''da öğretmenler odasında yapılacaktır.', 'staff', '{}', '{}', now() - interval '3 days', :owner, :'loc'::uuid);

-- 6) Takvim etkinlikleri (göreli)
insert into events (organization_id, title, event_date, type, description, location, created_by, location_id) values
  (:org, 'Kasım veli toplantısı', current_date + 17, 'veli_toplantisi', 'Tüm sınıflar için dönem değerlendirmesi.', 'Çok amaçlı salon', :owner, :'loc'::uuid),
  (:org, 'Oyuncak Müzesi gezisi', current_date + 4, 'okul_etkinligi', 'Papatya sınıfı gezisi.', 'Oyuncak Müzesi', :owner, :'loc'::uuid),
  (:org, 'Cumhuriyet Bayramı kutlaması', current_date + 8, 'okul_etkinligi', 'Bahçede tören ve şarkılar.', 'Okul bahçesi', :owner, :'loc'::uuid),
  (:org, 'Kayıt yenileme haftası', current_date + 42, 'kayit_yenileme', 'Mevcut öğrenciler için kayıt yenileme başlangıcı.', null, :owner, :'loc'::uuid);

-- 7) Giderler (bu ay + geçen ay + iki maaş)
insert into expenses (organization_id, description, amount, category, expense_date, payment_method, counterparty, document_type, location_id) values
  (:org, 'Bu ayın mutfak alışverişi', 18450.00, 'mutfak-gida', date_trunc('month', current_date)::date + 2, 'card', 'Metro Market', 'fatura', :'loc'::uuid),
  (:org, 'Elektrik faturası', 6230.50, 'fatura-kira', date_trunc('month', current_date)::date + 7, 'transfer', 'BEDAŞ', 'fatura', :'loc'::uuid),
  (:org, 'Boya ve kırtasiye malzemesi', 3120.00, 'kirtasiye-egitim', date_trunc('month', current_date)::date + 9, 'cash', 'Kırtasiye Dünyası', 'makbuz', :'loc'::uuid),
  (:org, 'Servis yakıt gideri', 4800.00, 'ulasim-servis', date_trunc('month', current_date)::date + 11, 'card', 'Opet', 'fatura', :'loc'::uuid),
  (:org, 'Temizlik malzemeleri', 2275.00, 'temizlik-hijyen', date_trunc('month', current_date)::date + 13, 'cash', 'Temizlik Market', 'makbuz', :'loc'::uuid),
  (:org, 'Geçen ayın mutfak alışverişi', 17900.00, 'mutfak-gida', (date_trunc('month', current_date) - interval '1 month')::date + 3, 'card', 'Metro Market', 'fatura', :'loc'::uuid),
  (:org, 'Doğalgaz faturası', 2140.00, 'fatura-kira', (date_trunc('month', current_date) - interval '1 month')::date + 8, 'transfer', 'İGDAŞ', 'fatura', :'loc'::uuid),
  (:org, 'Bahçe oyun grubu bakımı', 7500.00, 'bakim-onarim', (date_trunc('month', current_date) - interval '1 month')::date + 17, 'transfer', 'Oyun Park Ltd.', 'fatura', :'loc'::uuid),
  (:org, 'Personel maaşları (iki ay önce)', 142000.00, 'personel-maas', (date_trunc('month', current_date) - interval '1 day')::date - interval '1 month', 'transfer', null, null, :'loc'::uuid),
  (:org, 'Personel maaşları (geçen ay)', 142000.00, 'personel-maas', (date_trunc('month', current_date) - interval '1 day')::date, 'transfer', null, null, :'loc'::uuid);

-- 8) Yoklama (son 15 takvim gününün iş günleri, bugün dahil)
with gunler as (
  select d::date as gun from generate_series(current_date - 14, current_date, interval '1 day') d
  where extract(isodow from d) < 6
), aktif as (
  select k.id, k.class_id, row_number() over (order by k.id) as n
  from children k where k.organization_id = :org and k.status = 'active' and k.class_id is not null
)
insert into attendance (organization_id, child_id, class_id, date, status, check_in_at, recorded_by, location_id)
select :org, a.id, a.class_id, g.gun,
  case ((a.n * 7 + extract(day from g.gun)::int) % 11)
    when 0 then 'absent' when 1 then 'late' when 2 then 'excused' else 'present' end,
  case when ((a.n * 7 + extract(day from g.gun)::int) % 11) in (0, 2) then null
       else (g.gun + time '08:35')::timestamptz + ((a.n % 25) * interval '2 minutes') end,
  :teacher, :'loc'::uuid
from aktif a cross join gunler g
where not exists (select 1 from attendance t where t.child_id = a.id and t.date = g.gun);

-- 9) Personel + izinler (göreli)
insert into staff_members (id, organization_id, name, role, phone, email, default_shift, active, location_id) values
  ('90000000-9999-0000-0000-000000000e04', :org, 'Ayşe Yılmaz', 'ogretmen', '0533 444 55 01', 'ayse.yilmaz@ornek.test', 'ogle', true, :'loc'::uuid),
  ('90000000-9999-0000-0000-000000000e05', :org, 'Merve Kaya', 'yardimci', '0533 444 55 02', null, 'sabah', true, :'loc'::uuid),
  ('90000000-9999-0000-0000-000000000e06', :org, 'Nuran Demir', 'temizlik', '0533 444 55 03', null, 'tam-gun', true, :'loc'::uuid),
  ('90000000-9999-0000-0000-000000000e07', :org, 'Selim Arı', 'idari', '0533 444 55 04', 'selim.ari@ornek.test', 'tam-gun', true, :'loc'::uuid),
  ('90000000-9999-0000-0000-000000000e08', :org, 'Gül Özkan', 'ogretmen', '0533 444 55 05', null, 'sabah', false, :'loc'::uuid)
on conflict (id) do nothing;

insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, note, status, requested_by, resolved_by, resolved_at) values
  (:org, '90000000-9999-0000-0000-000000000e05', 'hastalik', current_date + 1, current_date + 2, 'Doktor raporu eklenecek.', 'pending', :owner, null, null),
  (:org, '90000000-9999-0000-0000-000000000e06', 'yillik', current_date + 7, current_date + 10, null, 'approved', :owner, :owner, now() - interval '1 day'),
  (:org, '90000000-9999-0000-0000-000000000e04', 'mazeret', current_date - 11, current_date - 11, 'Aile ziyareti.', 'rejected', :owner, :owner, now() - interval '9 days');

-- 10) Kura başvuruları (gelecek dönem)
insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, gender, guardian_name, guardian_phone, guardian_email, priority_flags, status, consent_kvkk_aydinlatma, location_id) values
  (:org, :'kura_donemi', 'Poyraz', 'Yavuz', '2023-04-11', 'male', 'Hande Yavuz', '0534 777 88 01', 'hande.yavuz@ornek.test', '{"sibling": true}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Bade', 'Soylu', '2023-07-02', 'female', 'Umut Soylu', '0534 777 88 02', null, '{}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Atlas', 'Keskin', '2022-12-19', 'male', 'Nazlı Keskin', '0534 777 88 03', 'nazli.keskin@ornek.test', '{"staff_child": true}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Elif Naz', 'Turan', '2023-02-27', 'female', 'Fikret Turan', '0534 777 88 04', null, '{}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Demir', 'Sarı', '2023-09-14', 'male', 'Gülşah Sarı', '0534 777 88 05', null, '{}', 'pending', false, :'loc'::uuid),
  (:org, :'kura_donemi', 'Masal', 'Akın', '2022-11-30', 'female', 'Levent Akın', '0534 777 88 06', 'levent.akin@ornek.test', '{"sibling": true}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Aras', 'Bozkurt', '2023-05-08', 'male', 'Dilek Bozkurt', '0534 777 88 07', null, '{}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Zümra', 'Işık', '2023-01-21', 'female', 'Kaan Işık', '0534 777 88 08', null, '{}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Kuzey', 'Güler', '2022-10-05', 'male', 'Berna Güler', '0534 777 88 09', 'berna.guler@ornek.test', '{}', 'pending', true, :'loc'::uuid),
  (:org, :'kura_donemi', 'Eylül', 'Can', '2023-08-16', 'female', 'Taner Can', '0534 777 88 10', null, '{}', 'pending', true, :'loc'::uuid);

-- 11) EK — Elif'in konuşmasına 120 eski mesaj (öğretmen ↔ veli dönüşümlü; seed'in 4 mesajı en yeni kalır).
insert into messages (organization_id, thread_id, sender_user_id, sender_role, body, created_at)
select :org, t.id,
       case when g % 2 = 0 then :teacher::uuid else :parent::uuid end,
       case when g % 2 = 0 then 'teacher' else 'parent' end,
       case when g % 2 = 0 then format('Bugün etkinlikte Elif çok keyifliydi (%s).', g) else format('Teşekkürler öğretmenim, haber verdiğiniz için (%s).', g) end,
       now() - ((130 - g) * interval '3 hours')
from generate_series(1, 120) g
cross join (select mt.id from message_threads mt
            join children k on k.id = mt.child_id
            where mt.organization_id = :org and k.first_name = 'Elif' and k.last_name = 'Demir' limit 1) t
where not exists (select 1 from messages m where m.thread_id = t.id and m.body like 'Bugün etkinlikte Elif çok keyifliydi (1).%');

-- 12) EK — Can için karara bağlanmış iki mazeret (geçmiş listesi dolsun).
insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, description, status, requested_by, resolved_by, resolved_at, resolution_note)
select :org, k.id, current_date - 9, current_date - 8, 'hastalik', 'Grip, doktor raporu var.', 'approved', :parent, :owner, now() - interval '8 days', 'Geçmiş olsun.'
from children k where k.organization_id = :org and k.first_name = 'Can' and k.last_name = 'Yılmaz'
  and not exists (select 1 from absence_notices a where a.child_id = k.id and a.date_from = current_date - 9);
insert into absence_notices (organization_id, child_id, date_from, date_to, reason_type, description, status, requested_by, resolved_by, resolved_at, resolution_note)
select :org, k.id, current_date - 4, current_date - 4, 'seyahat', 'Aile ziyareti.', 'rejected', :parent, :owner, now() - interval '3 days', 'Belge eklenmedi.'
from children k where k.organization_id = :org and k.first_name = 'Can' and k.last_name = 'Yılmaz'
  and not exists (select 1 from absence_notices a where a.child_id = k.id and a.date_from = current_date - 4);

select 'children' as t, count(*) from children where organization_id = :org
union all select 'classes', count(*) from classes where organization_id = :org
union all select 'guardians', count(*) from guardians where organization_id = :org
union all select 'invoices', count(*) from invoices where organization_id = :org
union all select 'payments', count(*) from payments where organization_id = :org
union all select 'announcements', count(*) from announcements where organization_id = :org
union all select 'events', count(*) from events where organization_id = :org
union all select 'expenses', count(*) from expenses where organization_id = :org
union all select 'attendance', count(*) from attendance where organization_id = :org
union all select 'staff_members', count(*) from staff_members where organization_id = :org
union all select 'staff_leaves', count(*) from staff_leaves where organization_id = :org
union all select 'applications', count(*) from applications where organization_id = :org
union all select 'messages', count(*) from messages where organization_id = :org
union all select 'absence_notices', count(*) from absence_notices where organization_id = :org;

commit;
