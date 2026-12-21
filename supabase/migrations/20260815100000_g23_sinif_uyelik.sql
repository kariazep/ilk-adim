-- G23 Faz 1 — sınıf üyelik tarihçesi: yeni `class_memberships` tablosu +
-- senkron `children` trigger'ı (`sync_class_membership_trg`) + backfill.
-- Kaynak: docs/plans/23-gunluk-bulten.md §3 + §4 Faz 1 (kullanıcı onaylı
-- plan), G23 Faz 1 görev kartı (Opus). İskelet: 20260813100000_g21_sofor_
-- sema.sql:1-30,122-146 (GERİ ALMA yorum biçimi + "kapat+ekle" atama
-- tarihçesi deseni — driver_route_assignments AYNEN: `updated_at` YOK,
-- `created_at`+`created_by` VAR), 20260812160000_g20_son_aktif_kampus.sql:
-- 19-30 (trigger fonksiyonu güvenlik duruşu — `security definer set
-- search_path = public`, grant/revoke bloğu YAZILMAZ), 20260805200000_
-- gelisim_sema.sql:87-106 (3 dallı SELECT RLS'in birebir yazım şekli).
--
-- AMAÇ: bugünkü şemada sınıf üyelik tarihçesi YOK — nakilde/sınıf silmede
-- eski sınıf izsiz kayboluyor, dolayısıyla "veli yalnız çocuğunun o sınıfa
-- kayıtlı olduğu tarih aralığındaki bültenleri görür" kuralı RLS'te ifade
-- edilemiyor (G23'ün asıl amacı — bülten tabloları Faz 2'nin işi, BU
-- MİGRATION'DA YAZILMAZ). `class_memberships` bu eksiği kapatır; yan
-- kazanım nakilde/sınıf silmede eski sınıfın izsiz kaybolmaması.
--
-- ÜYELİK SENKRONU TEK NOKTADA (Uygulama kararı m, Opus K1): `children.
-- class_id`'yi yazan BEŞ yol var (upsert_child_with_guardians, enroll_
-- application, transfer_child, on_class_soft_delete() trigger'ı, doğrudan
-- PostgREST — children_update policy'si) + gelecekteki her yol. Bunların
-- HİÇBİRİ yeniden tanımlanmıyor — tek bir `children` AFTER trigger'ı
-- (`sync_class_membership_trg`) hepsini tek noktada kapsıyor.
--
-- GERİ-YÜKLEME DALI YOK: `soft_delete_child` yalnız `deleted_at` yazar;
-- `deleted_at`'i tekrar NULL'a çeken hiçbir yol repoda YOKTUR (grep:
-- restore_child/undelete/deleted_at = null → 0 sonuç, G23 Faz 1 görev kartı
-- §5'te doğrulandı). Bu yüzden trigger'da bir "yeniden-açma" dalı
-- YAZILMADI — gelecekte bir restore RPC'si eklenirse trigger'a bu dal
-- eklenmelidir.
--
-- BİLİNÇLİ GERİLİM: `children.class_id`'nin FK'si `on delete set null`
-- iken (20260727221226_domain_core.sql:41), aşağıdaki `class_memberships.
-- class_id` FK'si `on delete restrict`. Bir sınıfın hard-delete'i artık
-- `restrict` ile DB'de bloklanır — istemci zaten soft delete kullanıyor
-- (`classes.deleted_at` + `on_class_soft_delete()` trigger'ı,
-- 20260730100000_children.sql:11-20), bu yol ETKİLENMEZ.
--
-- GERİ ALMA (ters sırada):
--   drop trigger if exists sync_class_membership_trg on public.children;
--   drop function if exists public.sync_class_membership_trg();
--   drop table if exists public.class_memberships;
--   (RLS policy'leri/index'leri/grant'ları tabloyla birlikte gider)

-- ════════════════════════════════════════════════════════════════════
-- 1. class_memberships tablosu (Katman B — `location_id` kolonu YOK,
--    `set_location_default` trigger'ı BAĞLANMAZ). `updated_at`/trigger
--    yok; `created_at`+`created_by` VAR (`driver_route_assignments`
--    emsali, Opus k1 — "kapat+ekle" deseni, değiştirme değil).
-- ════════════════════════════════════════════════════════════════════

create table class_memberships (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  class_id uuid not null references classes(id) on delete restrict,
  started_on date not null,
  ended_on date,                       -- null = açık üyelik
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),   -- trigger bağlamında auth.uid(); servis yolunda null
  check (ended_on is null or ended_on >= started_on),
  constraint class_memberships_org_id_unique unique (organization_id, id)
);
create unique index class_memberships_tek_acik_idx
  on class_memberships (child_id) where ended_on is null;
create index on class_memberships (class_id, started_on);
create index on class_memberships (child_id);
revoke all on table class_memberships from public, anon;
grant select on table class_memberships to authenticated;
grant all on table class_memberships to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — staff (owner/admin, org) / teacher (current_teacher_class_ids)
--    / guardian (current_guardian_child_ids — LOKASYONSUZ, veli kilidi:
--    teknik-mimari.md:320-326, 20260812110000:12-16 uyarısı AYNEN — veli
--    RLS dallarına lokasyon koşulu ASLA konmaz). Yazma policy'si YOK (tek
--    yazma yolu bu migration'ın trigger'ı + Faz 2'nin service_role EF'i).
-- ════════════════════════════════════════════════════════════════════

alter table class_memberships enable row level security;

create policy "class_memberships_staff_select" on class_memberships
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "class_memberships_teacher_select" on class_memberships
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and class_id in (select public.current_teacher_class_ids())
  );

create policy "class_memberships_guardian_select" on class_memberships
  for select using (
    child_id in (select public.current_guardian_child_ids())
  );

-- ════════════════════════════════════════════════════════════════════
-- 3. sync_class_membership_trg() — TEK senkron nokta (Uygulama kararı m).
--    `children` üzerinde AFTER INSERT OR UPDATE OF class_id, deleted_at.
--    Tarihler HER YERDE İstanbul-günü (current_date/now()::date YASAK,
--    Opus Ö6; 20260807130000_mazeret_tz.sql:66-68 yazılı dersi).
--
--    Guard'lar (Opus uygulama notları):
--    1. `update of class_id, deleted_at` kolon SET listesinde geçerse
--       değer aynı kalsa bile tetiklenir — `is distinct from` guard'ları
--       olmadan her no-op UPDATE üyeliği gereksiz kapatıp yeniden açardı.
--    2. TG_OP = INSERT dalında OLD yoktur — dallar TG_OP üzerinden ayrılır.
--    3. Kapat ÖNCE, aç SONRA — `class_memberships_tek_acik_idx` partial
--       unique ihlali olmasın (aynı-gün kapat+aç meşrudur, `ended_on >=
--       started_on` check'i `=`'e izin verir).
--    4. Açma dalı yalnız `class_id is not null and deleted_at is null`
--       iken çalışır — silinmiş çocuğa yeni üyelik açılmaz (fail-closed).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.sync_class_membership_trg()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if tg_op = 'INSERT' then
    if new.class_id is not null and new.deleted_at is null then
      insert into class_memberships (organization_id, child_id, class_id, started_on, created_by)
      values (new.organization_id, new.id, new.class_id, v_today, auth.uid());
    end if;
    return new;
  end if;

  -- TG_OP = 'UPDATE'. deleted_at NULL'dan dolduysa açık üyeliği kapat.
  if new.deleted_at is distinct from old.deleted_at and new.deleted_at is not null then
    update class_memberships set ended_on = v_today
    where child_id = new.id and ended_on is null;
  end if;

  -- class_id değiştiyse: açık üyeliği kapat (yukarıda henüz kapanmadıysa)
  -- + null'dan farklıysa ve çocuk silinmemişse yenisini aç.
  if new.class_id is distinct from old.class_id then
    update class_memberships set ended_on = v_today
    where child_id = new.id and ended_on is null;

    if new.class_id is not null and new.deleted_at is null then
      insert into class_memberships (organization_id, child_id, class_id, started_on, created_by)
      values (new.organization_id, new.id, new.class_id, v_today, auth.uid());
    end if;
  end if;

  return new;
end;
$$;

create trigger sync_class_membership_trg
  after insert or update of class_id, deleted_at on public.children
  for each row execute function public.sync_class_membership_trg();

-- ════════════════════════════════════════════════════════════════════
-- 4. Backfill — mevcut çocuklar için açık üyelik. `started_on =
--    enrollment_date` (Uygulama kararı h): yaklaşıklıktır ve zararsızdır —
--    deploy anında hiç bülten yokken geçmişe dönük erişim tanımlamak yan
--    etki üretmez. Doğrudan `class_memberships`'a yazar (children
--    trigger'ını TETİKLEMEZ) → çift satır riski yok; yine de idempotent
--    yazıldı (`not exists` guard'ı). Seed'e ek gerekmez — seed INSERT'leri
--    (supabase/seed.sql) trigger'ı tetikler, üç seed çocuğu için üyelik
--    satırı otomatik doğar (bu migration'ın çalıştığı `db reset` anında
--    `children` tablosu henüz boştur — seed migration'lardan SONRA koşar,
--    supabase/config.toml:71).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_backfilled int;
  v_live_count int;
begin
  insert into class_memberships (organization_id, child_id, class_id, started_on)
  select c.organization_id, c.id, c.class_id, c.enrollment_date
  from children c
  where c.class_id is not null
    and c.deleted_at is null
    and not exists (
      select 1 from class_memberships m
      where m.child_id = c.id and m.ended_on is null
    );

  get diagnostics v_backfilled = row_count;

  select count(*) into v_live_count
  from children
  where class_id is not null and deleted_at is null;

  raise notice 'G23 backfill: % class_memberships satiri eklendi (class_id dolu-canli cocuk sayisi: %)',
    v_backfilled, v_live_count;

  if v_backfilled <> v_live_count then
    raise exception 'G23 backfill: eklenen satir sayisi (%) class_id dolu-canli cocuk sayisiyla (%) esit degil',
      v_backfilled, v_live_count;
  end if;
end $$;
