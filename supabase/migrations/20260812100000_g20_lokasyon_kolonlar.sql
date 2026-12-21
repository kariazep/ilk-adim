-- G20 Faz 2 (A bloğu) — Katman A'daki 19 operasyonel tabloya `location_id`
-- yayılımı: kolon (null kabul eder) → backfill (org'un en eski aktif
-- lokasyonuna) → assert (DO-blok, satır kaybı/null kalıntı yok kanıtı) →
-- NOT NULL → FK → `(organization_id, location_id)` indeksi. Bu migration
-- HİÇBİR RLS policy'sini değiştirmez (B bloğu, 20260812110000'in işi) ve
-- Katman B tablolarına (class_teachers/guardians/child_guardians/…, tam
-- liste docs/plans/20-lokasyon.md Faz 0 tablosu) KOLON EKLEMEZ.
--
-- Ek olarak iki destekleyici trigger kurar (Fable onaylı ek karar kaydı,
-- docs/plans/20-lokasyon.md "Ek karar kaydı — Faz 2 uygulama ekleri"):
--   S1 — `organizations` AFTER INSERT: her yeni org'a otomatik "Merkez"
--        lokasyonu (Faz 1'in seed'i yalnız migration ANINDA var olan
--        org'ları kapsar; S1 bunu kalıcı hale getirir).
--   S2 — 19 Katman A tablosunun ortak BEFORE INSERT trigger'ı: null gelen
--        `location_id`'yi çocuktan → sınıftan → org'un TEK aktif
--        lokasyonundan türetir; çok lokasyonlu bir org'da hâlâ null ise
--        NOT NULL kısıtı fail-closed reddeder (RPC'lerin location_id'yi
--        AÇIKÇA vermesi Faz 3'ün işi).
-- S1/S2 olmadan mevcut 44 pgTAP fikstürü ve onboarding akışı (lokasyonsuz
-- org üretirler) NOT NULL + backfill'den SONRA kırılırdı.
--
-- Kaynak: G20 Faz 2 görev kartı (Opus) + docs/plans/20-lokasyon.md Faz 2 +
-- "Ek karar kaydı" bölümü. İskelet: 20260811100000_g20_lokasyon_temel.sql
-- (rollback yorumu kalıbı, `min(uuid)` tuzağı dersi), 20260730100000_
-- children.sql (AFTER trigger + security definer plpgsql).
--
-- GERİ ALMA (ters sırada):
--   drop trigger if exists org_default_location on public.organizations;
--   drop function if exists public.create_default_location();
--   -- 19 tablonun her biri için:
--   drop trigger if exists set_location_default on public.<tablo>;
--   alter table <tablo> drop column location_id;   -- FK + index + not null kolonla birlikte gider
--   drop function if exists public.set_location_id_default();

-- ════════════════════════════════════════════════════════════════════
-- A1. Katman A — 19 tablonun listesi (plan §Faz 0 karar matrisi AYNEN,
--     DEĞİŞTİRİLMEZ/EKLENMEZ/ÇIKARILMAZ). Bu liste aşağıdaki A4'te kurulan
--     `g20_sayac` geçici tablosunda TEK SEFER somutlaşır — A4'ün kolon
--     ekleme/backfill/assert/sertleştirme DO-bloklarının HEPSİ bu tek
--     tablodan okur (A1'in "tek dizi, DO-bloklarında kullan" kararı).
--
--     classes, children, staff_members, service_routes, fee_plans, events,
--     announcements, applications, lotteries, expenses, attendance,
--     daily_reports, invoices, payments, medication_logs,
--     development_reports, absence_notices, communication_logs, media_items
--
--     Katman B (kolon EKLENMEZ — erişim üst kayıttan türetilir, plan Faz 0
--     tablosu): class_teachers, guardians, child_guardians, child_contacts,
--     child_health_profiles, child_documents, consents, staff_leaves,
--     lottery_snapshots, lottery_results, distributions, message_threads,
--     messages, announcement_templates, kvkk_requests, invitations,
--     audit_log, idempotency_keys, rate_limits, platform tabloları.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- A2. (S1) Yeni org → otomatik "Merkez". Faz 1'in seed'i yalnız migration
--     ANINDA var olan org'ları kapsıyordu; bu trigger kalıcı hale getirir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_default_location()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into locations (organization_id, name) values (new.id, 'Merkez')
  on conflict (organization_id, name) do nothing;
  return new;
end; $$;

create trigger org_default_location after insert on public.organizations
  for each row execute function public.create_default_location();

-- Savunma amaçlı: Faz 1 seed'i ile bu migration'ın uygulanması arasında
-- açılmış, lokasyonsuz kalmış bir org varsa tamamla (Faz 1 seed'inin
-- `where not exists` sorgusunun AYNISI, 20260811100000_g20_lokasyon_
-- temel.sql). A4'ün backfill'i BAŞARILI olabilmesi için HER org'un en az
-- bir lokasyonu olması ŞARTTIR — bu adım A4'ten ÖNCE gelmek ZORUNDADIR.
insert into locations (organization_id, name)
select o.id, 'Merkez'
from organizations o
where not exists (select 1 from locations l where l.organization_id = o.id);

-- Aynı savunmanın ikinci yarısı: yukarıdaki insert bir org'a Merkez açtıysa,
-- o org'un MEVCUT admin/teacher/accounting üyelerinin ATAMASI da yoktur
-- (Faz 1 seed'i onları kaçırdı, Faz 1 trigger'ı yalnız üyelik INSERT anında
-- çalışır). B bloğunun lokasyon koşulu devreye girince bu üyeler HİÇBİR ŞEY
-- göremezdi. Yalnız TEK lokasyonlu org'larla sınırlı — çok lokasyonlu bir
-- org'da bilinçli yapılmış dar atamaları GENİŞLETMEMEK için.
insert into user_locations (organization_id, user_id, location_id)
select m.organization_id, m.user_id, l.id
from organization_members m
join locations l on l.organization_id = m.organization_id
join profiles p on p.id = m.user_id
where m.status = 'active'
  and m.role in ('admin','teacher','accounting')
  and (select count(*) from locations l2 where l2.organization_id = m.organization_id) = 1
on conflict (user_id, location_id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- A3. (S2) Ortak `location_id` doldurma trigger'ı — 19 tabloya BEFORE
--     INSERT. `min(uuid)` KULLANILMAZ (Postgres'te uuid için tanımlı değil
--     — Faz 1 dersi): önce count() ile "gerçekten tek mi" doğrulanır, sonra
--     ayrı bir sorguyla limit 1 ile o tek satır çekilir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_location_id_default()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_row jsonb := to_jsonb(new);
  v_location uuid;
  v_count int;
begin
  if new.location_id is not null then return new; end if;

  -- 1) Çocuk türevli (attendance/daily_reports/invoices/medication_logs/…)
  if v_row ? 'child_id' and (v_row->>'child_id') is not null then
    select location_id into v_location from children where id = (v_row->>'child_id')::uuid;
  end if;

  -- 2) Sınıf türevli (media_items/attendance/…)
  if v_location is null and v_row ? 'class_id' and (v_row->>'class_id') is not null then
    select location_id into v_location from classes where id = (v_row->>'class_id')::uuid;
  end if;

  -- 3) Org'un TEK aktif lokasyonu (tek kampüslü okul — yönetim yükü sıfır)
  if v_location is null then
    select count(*) into v_count from locations
     where organization_id = new.organization_id and is_active;
    if v_count = 1 then
      select id into v_location from locations
       where organization_id = new.organization_id and is_active limit 1;
    end if;
  end if;

  -- Hâlâ null ise BİLEREK null bırakılır -> NOT NULL kısıtı fail-closed reddeder
  -- (çok lokasyonlu org'da çağıran location_id'yi AÇIKÇA vermek zorunda — Faz 3).
  new.location_id := v_location;
  return new;
end; $$;

-- payments tablosunda child_id yok, invoice_id var → 3. dala (org tek
-- lokasyon) düşer; Faz 3'te record_payment RPC'si faturadan türetecek
-- (docs/plans/20-lokasyon.md "Faz 3'e ek devirler"), bu migration'da EK DAL
-- YAZILMAZ.
create trigger set_location_default before insert on public.classes
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.children
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.staff_members
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.service_routes
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.fee_plans
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.events
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.announcements
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.applications
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.lotteries
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.expenses
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.attendance
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.daily_reports
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.invoices
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.payments
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.medication_logs
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.development_reports
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.absence_notices
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.communication_logs
  for each row execute function public.set_location_id_default();
create trigger set_location_default before insert on public.media_items
  for each row execute function public.set_location_id_default();

-- ════════════════════════════════════════════════════════════════════
-- A4. Kolon ekleme → backfill → assert → sertleştirme (sıra BOZULMAZ).
--     `g20_sayac` geçici tablosu HEM satır-sayısı taban çizgisini taşır
--     HEM DE A1'in "tek dizi"sinin somut hâlidir — sonraki DÖRT DO-blok
--     (kolon/backfill/assert/sertleştirme) HEPSİ bu tabloyu okur.
-- ════════════════════════════════════════════════════════════════════

-- A4.1 — Sayaç (önce): 19 tablonun backfill-öncesi satır sayısı.
create temp table g20_sayac (sira int primary key, tablo text unique, once bigint);
insert into g20_sayac (sira, tablo) values
  (1,'classes'), (2,'children'), (3,'staff_members'), (4,'service_routes'),
  (5,'fee_plans'), (6,'events'), (7,'announcements'), (8,'applications'),
  (9,'lotteries'), (10,'expenses'), (11,'attendance'), (12,'daily_reports'),
  (13,'invoices'), (14,'payments'), (15,'medication_logs'),
  (16,'development_reports'), (17,'absence_notices'), (18,'communication_logs'),
  (19,'media_items');

do $$
declare r record; v_once bigint;
begin
  for r in select sira, tablo from g20_sayac order by sira loop
    execute format('select count(*) from %I', r.tablo) into v_once;
    update g20_sayac set once = v_once where tablo = r.tablo;
  end loop;
end $$;

-- A4.2 — Kolon: her tabloya location_id uuid (NULL kabul eder — doğrudan
-- NOT NULL YASAK, backfill'den ÖNCE zorlanamaz).
do $$
declare r record;
begin
  for r in select tablo from g20_sayac order by sira loop
    execute format('alter table %I add column location_id uuid', r.tablo);
  end loop;
end $$;

-- A4.3 — Backfill: isimden bağımsız, deterministik — org'un EN ESKİ aktif
-- lokasyonuna bağlanır ('Merkez' string'ine BAĞLANMAZ; tipik kurulumda bu
-- odur çünkü Faz 1 seed'i onu ilk açar, ama backfill created_at sırasına
-- göre çalışır, isme göre DEĞİL).
do $$
declare r record;
begin
  for r in select tablo from g20_sayac order by sira loop
    execute format($f$
      update %I x set location_id = (
        select l.id from locations l
        where l.organization_id = x.organization_id and l.is_active
        order by l.created_at, l.id limit 1
      ) where x.location_id is null
    $f$, r.tablo);
  end loop;
end $$;

-- A4.4 — Assert (kabul kriteri kanıtı, plan §Faz 2 madde 3): her tablo için
-- null-kalıntı YOK ve satır sayısı backfill öncesi/sonrası EŞİT. Çıktılar
-- `raise notice` ile loglanır (rapora yapıştırılacak kanıt).
do $$
declare
  r record;
  v_total bigint;
  v_null bigint;
begin
  for r in select tablo, once from g20_sayac order by sira loop
    execute format('select count(*), count(*) filter (where location_id is null) from %I', r.tablo)
      into v_total, v_null;

    raise notice 'G20 backfill — %: toplam=%, null=%', r.tablo, v_total, v_null;

    if v_null > 0 then
      raise exception 'G20 backfill eksik: % tablosunda % satir location_id null', r.tablo, v_null;
    end if;

    if v_total <> r.once then
      raise exception 'G20 backfill satir sayisi degisti: % tablosu backfill oncesi % simdi %', r.tablo, r.once, v_total;
    end if;
  end loop;
end $$;

-- A4.5 — Sertleştirme: NOT NULL → FK (`on delete cascade` YOK, lokasyon
-- silinmiyor/pasife alınıyor) → `(organization_id, location_id)` indeksi
-- (tek başına `(location_id)` indeksi EKLENMEZ; mevcut indeks/constraint
-- DROP EDİLMEZ).
do $$
declare r record;
begin
  for r in select tablo from g20_sayac order by sira loop
    execute format('alter table %I alter column location_id set not null', r.tablo);
    execute format('alter table %I add constraint %I foreign key (location_id) references locations(id)',
      r.tablo, r.tablo || '_location_id_fkey');
    execute format('create index %I on %I (organization_id, location_id)',
      r.tablo || '_organization_id_location_id_idx', r.tablo);
  end loop;
end $$;

drop table g20_sayac;
