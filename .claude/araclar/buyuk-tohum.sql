-- .claude/araclar/buyuk-tohum.sql — ölçek tohumu (G113 §9.0 madde 12; dalga 2 D25 sayfalama kapısı).
-- Verilen okula 12 sınıf, 300 öğrenci, 300 veli, ≈1 000 fatura, 50 duyuru, 120 mesajlı bir konuşma,
-- 10 iş günü yoklama, 40 personel, 60 kura başvurusu, 20 etkinlik, 30 gider ekler. YALNIZ yerel dev DB;
-- `db reset` geri alır. Fable aracıdır, proje kodu değildir; CI ve canlıya uygulanmaz.
--
-- DOCKER DÖNEMİ ARACI (Y8-7, 2026-12-21): proje Docker'ı ve Supabase komut satırı aracını bıraktı; aşağıdaki kullanım
-- satırı o dönemin kaydıdır ve bugün koşmaz. Dosya gömülü kümeye uyarlanmadı (abonelik ve öğretmen / veli hesabı gibi
-- sökülmüş kavramlar taşır); yeniden gerekirse önce gözden geçirilir.
--
-- Kullanım (okul önce gerçek create-organization EF'iyle açılır — scratchpad okul-kur.mjs):
--   docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
--     -v org="'<organization uuid>'" -v owner="'<kurucu auth.users uuid>'" < .claude/araclar/buyuk-tohum.sql
--
-- Öğretmen ve veli hesapları (mesaj konuşması için) burada açılır: buyuk-ogretmen@ornek.local ve
-- buyuk-veli@ornek.local, şifre DemoOkul2026! (seed demo şifresi). Abonelik, 300 öğrenciyi taşıyan
-- ilk aktif pakete alınır (deneme sınırı 30 öğrenci; kataloğun kendisine dokunulmaz).
begin;

select l.id::text as loc
from locations l
where l.organization_id = :org::uuid and l.is_active
order by l.created_at, l.id
limit 1 \gset

select (t.y)::text || '-' || (t.y + 1)::text as cari_yil,
       (t.y + 1)::text || '-' || (t.y + 2)::text as kura_donemi
from (select case when extract(month from current_date) >= 8
                  then extract(year from current_date)::int
                  else extract(year from current_date)::int - 1 end as y) t \gset

\echo büyük tohum: okul :org · kampüs :loc · cari yıl :cari_yil

-- 0) (Y2-4, 2026-11-12) Abonelik/paket adımı KALDIRILDI — abonelik tabloları yerel Windows
--    geçişinde düşürüldü; öğrenci sınırı yok, tohum doğrudan hesaplarla başlar.

-- 1) Öğretmen + veli hesapları
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current, raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000021','authenticated','authenticated','buyuk-ogretmen@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(), '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb,
   '{"full_name":"Büyük Okul Öğretmeni","legal_kanal":"register","legal_aydinlatma_surum":"v0.3-2026-10","legal_kosullar_surum":"v0.3-2026-10"}'::jsonb),
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000022','authenticated','authenticated','buyuk-veli@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(), '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb,
   '{"full_name":"Büyük Okul Velisi","legal_kanal":"register","legal_aydinlatma_surum":"v0.3-2026-10","legal_kosullar_surum":"v0.3-2026-10"}'::jsonb)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u where u.id in ('90000000-0000-0000-0000-000000000021','90000000-0000-0000-0000-000000000022')
on conflict (provider_id, provider) do nothing;

insert into organization_members (organization_id, user_id, role) values
  (:org::uuid, '90000000-0000-0000-0000-000000000021', 'teacher'),
  (:org::uuid, '90000000-0000-0000-0000-000000000022', 'parent')
on conflict (organization_id, user_id) do nothing;

-- 2) Sınıflar: EF'in açtığı A1 + 11 yeni
insert into classes (organization_id, name, age_group, capacity, academic_year, shift, location_id)
select :org::uuid, 'A' || g, case when g <= 4 then '3-4 yaş' when g <= 8 then '4-5 yaş' else '5-6 yaş' end, 25, :'cari_yil',
       case when g % 2 = 0 then 'ogle' else 'sabah' end, :'loc'::uuid
from generate_series(2, 12) g
where not exists (select 1 from classes c where c.organization_id = :org::uuid and c.name = 'A' || g);

-- 3) 300 öğrenci (ad × soyad tablosu), sınıf başına 25
create temp table b_ad (n int, ad text) on commit drop;
insert into b_ad select row_number() over (), x from unnest(array[
  'Ada','Ahmet','Aylin','Bora','Bilge','Cem','Ceren','Deniz','Derin','Efe','Ela','Emre','Esra','Furkan','Gizem',
  'Hakan','Hira','İrem','Kaan','Kayra','Lara','Mehmet','Melis','Mustafa','Naz','Ömer','Pelin','Rüya','Sarp','Yağmur']) x;
create temp table b_soyad (n int, soyad text) on commit drop;
insert into b_soyad select row_number() over (), x from unnest(array[
  'Yılmaz','Kaya','Demir','Şahin','Çelik','Yıldız','Yıldırım','Öztürk','Aydın','Özdemir']) x;

insert into children (organization_id, class_id, first_name, last_name, birth_date, gender, status, location_id)
select :org::uuid, c.id, a.ad, s.soyad,
       date '2020-01-01' + ((g * 37) % 1400), case when g % 2 = 0 then 'female' else 'male' end,
       case when g % 40 = 0 then 'on_leave' else 'active' end, :'loc'::uuid
from generate_series(1, 300) g
join b_ad a on a.n = ((g - 1) % 30) + 1
join b_soyad s on s.n = (((g - 1) / 30) % 10) + 1
join classes c on c.organization_id = :org::uuid and c.name = 'A' || (((g - 1) / 25) + 1)
where not exists (select 1 from children k where k.organization_id = :org::uuid and k.first_name = a.ad and k.last_name = s.soyad and k.class_id = c.id);

-- 4) 300 veli (çocuk başına bir birincil veli); ilk çocuğun velisi buyuk-veli hesabına bağlı
insert into guardians (organization_id, user_id, full_name, phone, email)
select :org::uuid, case when r.n = 1 then '90000000-0000-0000-0000-000000000022'::uuid else null end,
       case when r.n % 2 = 0 then 'Ayşe ' else 'Mehmet ' end || k.last_name,
       '0530 ' || lpad((100 + r.n)::text, 3, '0') || ' ' || lpad(((r.n * 7) % 100)::text, 2, '0') || ' ' || lpad(((r.n * 13) % 100)::text, 2, '0'),
       case when r.n = 1 then 'buyuk-veli@ornek.local' else 'veli' || r.n || '@buyuk.ornek.test' end
from (select k.id, k.last_name, row_number() over (order by k.created_at, k.id) as n
      from children k where k.organization_id = :org::uuid) r
join children k on k.id = r.id
where not exists (select 1 from child_guardians cg where cg.child_id = k.id);

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact, is_legal_representative)
select :org::uuid, r.id, g.id, case when r.n % 2 = 0 then 'anne' else 'baba' end, true, true, true, true
from (select k.id, k.last_name, row_number() over (order by k.created_at, k.id) as n
      from children k where k.organization_id = :org::uuid) r
join guardians g on g.organization_id = :org::uuid
   and g.email = case when r.n = 1 then 'buyuk-veli@ornek.local' else 'veli' || r.n || '@buyuk.ornek.test' end
where not exists (select 1 from child_guardians cg where cg.child_id = r.id);

-- 5) Öğretmen → A1 sınıfı
insert into class_teachers (organization_id, class_id, user_id)
select :org::uuid, c.id, '90000000-0000-0000-0000-000000000021'
from classes c where c.organization_id = :org::uuid and c.name = 'A1'
  and not exists (select 1 from class_teachers ct where ct.class_id = c.id and ct.user_id = '90000000-0000-0000-0000-000000000021');

-- 6) Aidat planı + ≈1 000 fatura (300 × 3 ay + ilk 100 için 4. ay) + ödemeler
insert into fee_plans (organization_id, name, amount, currency, period, academic_year, is_active)
select :org::uuid, 'Aylık Aidat ' || :'cari_yil', 6500.00, 'TRY', 'monthly', :'cari_yil', true
where not exists (select 1 from fee_plans f where f.organization_id = :org::uuid);

with aktif as (
  select k.id, row_number() over (order by k.created_at, k.id) as n from children k where k.organization_id = :org::uuid and k.status = 'active'
), plan as (select id from fee_plans where organization_id = :org::uuid order by created_at limit 1),
vadeler as (
  select (date_trunc('month', current_date) - interval '3 months' + interval '4 days')::date as vade, 0 as sira
  union all select (date_trunc('month', current_date) - interval '2 months' + interval '4 days')::date, 1
  union all select (date_trunc('month', current_date) - interval '1 month' + interval '4 days')::date, 2
  union all select (date_trunc('month', current_date) + interval '1 month' + interval '4 days')::date, 3
)
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status, location_id)
select :org::uuid, a.id, (select id from plan), d.vade, 6500.00,
  case
    when d.sira = 0 then case when a.n % 9 = 0 then 'overdue' else 'paid' end
    when d.sira = 1 then case when a.n % 7 = 0 then 'overdue' else 'paid' end
    when d.sira = 2 then case when a.n % 3 = 0 then 'overdue' when a.n % 3 = 1 then 'paid' else 'partial' end
    else 'pending'
  end, :'loc'::uuid
from aktif a cross join vadeler d
where (d.sira > 0 or a.n <= 100)
  and not exists (select 1 from invoices i where i.child_id = a.id and i.due_date = d.vade);

insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by, location_id)
select :org::uuid, i.id, case when i.status = 'paid' then i.amount else 3000.00 end, i.due_date - 2,
  case when (('x' || left(replace(i.id::text,'-',''), 4))::bit(16)::int) % 3 = 0 then 'cash'
       when (('x' || left(replace(i.id::text,'-',''), 4))::bit(16)::int) % 2 = 0 then 'transfer' else 'card' end,
  :owner::uuid, :'loc'::uuid
from invoices i
where i.organization_id = :org::uuid and i.status in ('paid','partial')
  and not exists (select 1 from payments p where p.invoice_id = i.id);

-- 7) 50 duyuru
insert into announcements (organization_id, title, body, audience, class_ids, attachment_urls, published_at, created_by, location_id)
select :org::uuid,
       case g % 5 when 0 then 'Veli toplantısı duyurusu ' when 1 then 'Etkinlik hatırlatması ' when 2 then 'Sağlık bilgilendirmesi ' when 3 then 'Kıyafet ve malzeme listesi ' else 'Tatil ve takvim bilgisi ' end || g,
       'Değerli velilerimiz, ' || g || ' numaralı duyurumuzun ayrıntıları aşağıdadır. Sorularınız için sınıf öğretmeninizle iletişime geçebilirsiniz. Katılımınız ve desteğiniz için teşekkür ederiz.',
       case when g % 10 = 0 then 'staff' when g % 4 = 0 then 'classes' else 'all' end,
       case when g % 4 = 0 and g % 10 <> 0 then array[(select id from classes c where c.organization_id = :org::uuid and c.name = 'A' || ((g % 12) + 1))] else '{}'::uuid[] end,
       '{}', now() - (g * interval '18 hours'), :owner::uuid, :'loc'::uuid
from generate_series(1, 50) g
where not exists (select 1 from announcements a where a.organization_id = :org::uuid and a.title like '% ' || g and a.title <> '');

-- 8) 120 mesajlı konuşma (ilk çocuk; öğretmen ↔ veli)
insert into message_threads (organization_id, child_id, class_id, last_message_at)
select :org::uuid, k.id, k.class_id, now() - interval '20 minutes'
from children k where k.organization_id = :org::uuid order by k.created_at, k.id limit 1
on conflict (organization_id, child_id) do nothing;

insert into messages (organization_id, thread_id, sender_user_id, sender_role, body, created_at)
select :org::uuid, t.id,
       case when g % 2 = 0 then '90000000-0000-0000-0000-000000000021'::uuid else '90000000-0000-0000-0000-000000000022'::uuid end,
       case when g % 2 = 0 then 'teacher' else 'parent' end,
       case when g % 2 = 0 then format('Bugün sınıfta resim çalışması yaptık, çok keyif aldı (%s).', g) else format('Haber verdiğiniz için teşekkürler öğretmenim (%s).', g) end,
       now() - ((121 - g) * interval '2 hours')
from generate_series(1, 120) g
cross join (select mt.id from message_threads mt where mt.organization_id = :org::uuid order by mt.created_at limit 1) t
where not exists (select 1 from messages m where m.thread_id = t.id);

-- 9) Yoklama: son 15 takvim gününün iş günleri × aktif öğrenci
with gunler as (
  select d::date as gun from generate_series(current_date - 14, current_date, interval '1 day') d where extract(isodow from d) < 6
), aktif as (
  select k.id, k.class_id, row_number() over (order by k.id) as n from children k where k.organization_id = :org::uuid and k.status = 'active'
)
insert into attendance (organization_id, child_id, class_id, date, status, check_in_at, recorded_by, location_id)
select :org::uuid, a.id, a.class_id, g.gun,
  case ((a.n * 7 + extract(day from g.gun)::int) % 13) when 0 then 'absent' when 1 then 'late' when 2 then 'excused' else 'present' end,
  case when ((a.n * 7 + extract(day from g.gun)::int) % 13) in (0, 2) then null else (g.gun + time '08:30')::timestamptz + ((a.n % 40) * interval '1 minute') end,
  '90000000-0000-0000-0000-000000000021', :'loc'::uuid
from aktif a cross join gunler g
where not exists (select 1 from attendance t where t.child_id = a.id and t.date = g.gun);

-- 10) 40 personel
insert into staff_members (organization_id, name, role, phone, email, default_shift, active, location_id)
select :org::uuid, a.ad || ' ' || s.soyad,
       case g % 6 when 0 then 'ogretmen' when 1 then 'ogretmen' when 2 then 'yardimci' when 3 then 'asci' when 4 then 'temizlik' else 'idari' end,
       '0540 ' || lpad((200 + g)::text, 3, '0') || ' 00 ' || lpad(g::text, 2, '0'), null,
       case g % 3 when 0 then 'sabah' when 1 then 'ogle' else 'tam-gun' end, g % 17 <> 0, :'loc'::uuid
from generate_series(1, 40) g
join b_ad a on a.n = ((g * 3) % 30) + 1
join b_soyad s on s.n = ((g * 7) % 10) + 1
where not exists (select 1 from staff_members m where m.organization_id = :org::uuid and m.name = a.ad || ' ' || s.soyad);

-- 11) 60 kura başvurusu
insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, gender, guardian_name, guardian_phone, guardian_email, priority_flags, status, consent_kvkk_aydinlatma, location_id)
select :org::uuid, :'kura_donemi', a.ad, s.soyad, date '2022-06-01' + ((g * 11) % 500), case when g % 2 = 0 then 'female' else 'male' end,
       'Veli ' || s.soyad, '0531 ' || lpad((300 + g)::text, 3, '0') || ' 11 ' || lpad(g::text, 2, '0'), null,
       case when g % 9 = 0 then '{"sibling": true}'::jsonb else '{}'::jsonb end, 'pending', g % 10 <> 0, :'loc'::uuid
from generate_series(1, 60) g
join b_ad a on a.n = ((g * 11) % 30) + 1
join b_soyad s on s.n = ((g * 3) % 10) + 1
where not exists (select 1 from applications p where p.organization_id = :org::uuid and p.child_first_name = a.ad and p.child_last_name = s.soyad);

-- 12) 20 etkinlik, 30 gider
insert into events (organization_id, title, event_date, type, description, location, created_by, location_id)
select :org::uuid, 'Etkinlik ' || g, current_date + (g * 3) - 15,
       case g % 3 when 0 then 'veli_toplantisi' when 1 then 'okul_etkinligi' else 'kayit_yenileme' end,
       'Takvim doluluğu için örnek etkinlik.', 'Okul', :owner::uuid, :'loc'::uuid
from generate_series(1, 20) g
where not exists (select 1 from events e where e.organization_id = :org::uuid and e.title = 'Etkinlik ' || g);

insert into expenses (organization_id, description, amount, category, expense_date, payment_method, counterparty, document_type, location_id)
select :org::uuid, 'Gider kalemi ' || g, 1000 + (g * 137) % 9000,
       case g % 6 when 0 then 'mutfak-gida' when 1 then 'fatura-kira' when 2 then 'kirtasiye-egitim' when 3 then 'ulasim-servis' when 4 then 'temizlik-hijyen' else 'bakim-onarim' end,
       current_date - (g * 2), case g % 3 when 0 then 'cash' when 1 then 'transfer' else 'card' end, 'Tedarikçi ' || g, 'fatura', :'loc'::uuid
from generate_series(1, 30) g
where not exists (select 1 from expenses e where e.organization_id = :org::uuid and e.description = 'Gider kalemi ' || g);

select 'children' as t, count(*) from children where organization_id = :org::uuid
union all select 'classes', count(*) from classes where organization_id = :org::uuid
union all select 'guardians', count(*) from guardians where organization_id = :org::uuid
union all select 'invoices', count(*) from invoices where organization_id = :org::uuid
union all select 'payments', count(*) from payments where organization_id = :org::uuid
union all select 'announcements', count(*) from announcements where organization_id = :org::uuid
union all select 'messages', count(*) from messages where organization_id = :org::uuid
union all select 'attendance', count(*) from attendance where organization_id = :org::uuid
union all select 'staff_members', count(*) from staff_members where organization_id = :org::uuid
union all select 'applications', count(*) from applications where organization_id = :org::uuid
union all select 'events', count(*) from events where organization_id = :org::uuid
union all select 'expenses', count(*) from expenses where organization_id = :org::uuid;

commit;
