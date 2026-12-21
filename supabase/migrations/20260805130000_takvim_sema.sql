-- Dalga 2 (iletişim) Görev 10: takvim omurgası — `events` tablosu (okul-geneli
-- eğitim takvimi) + doğrudan RLS CRUD (duyuru emsali — RPC'siz) + idempotent
-- `import_meb_event` RPC'si (MEB 2026-27 statik listesini @shared/meb-calendar
-- paketinden okula aktarır). Kaynak: .superpowers/sdd/2026-08-05-dalga-2-
-- iletisim/gorev-10-brief.md, spec §4. İskelet: 20260727223254_operations.sql
-- (announcements RLS deseni) + 20260805104000_mesajlasma_rpc.sql (ÜÇ KAPI +
-- audit kalıbı) + 20260805102000_veli_portali_sema.sql (dar tablo grant'ı).

-- ════════════════════════════════════════════════════════════════════
-- 1. events tablosu.
-- SELECT: TÜM org üyeleri (veli dahil — okul-geneli veri, daily_reports/
-- announcements'taki taslak/yayın ayrımı YOK). INSERT/UPDATE/DELETE: yalnız
-- owner/admin, DOĞRUDAN RLS (announcements'ın rol-ifadesi biçimiyle AYNI —
-- ama roller FARKLI: teacher burada YAZAMAZ, brief Interfaces AYNEN).
-- ════════════════════════════════════════════════════════════════════

create table events (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  event_date date not null,
  type text not null check (type in ('veli_toplantisi','kayit_yenileme','okul_etkinligi','resmi_tatil','diger')),
  description text,
  location text,
  -- source='meb': yalnız import_meb_event RPC'si yazar (meb_key dolu).
  -- source='school': owner/admin doğrudan RLS insert'i (meb_key null).
  source text not null default 'school' check (source in ('school','meb')),
  meb_key text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Partial unique: yalnız meb_key doluyken (MEB aktarımı) çakışma engellenir —
-- okul-kaynaklı (source='school') satırlarda meb_key her zaman null, aralarında
-- hiçbir tekillik kısıtı YOK (aynı org iki okul etkinliğini aynı gün açabilir).
create unique index events_organization_id_meb_key_key on events (organization_id, meb_key) where meb_key is not null;
create index on events (organization_id, event_date);
alter table events enable row level security;

create policy "events_select" on events
  for select using (
    organization_id in (select public.current_org_ids())
  );
create policy "events_insert" on events
  for insert with check (
    coalesce(public.current_role(organization_id), '') in ('owner','admin')
    and created_by = auth.uid()
  );
create policy "events_update" on events
  for update using (
    coalesce(public.current_role(organization_id), '') in ('owner','admin')
  );
create policy "events_delete" on events
  for delete using (
    coalesce(public.current_role(organization_id), '') in ('owner','admin')
  );

create trigger set_updated_at before update on public.events
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. import_meb_event — ÜÇ KAPI (rol + abonelik + girdi) + idempotent
-- upsert (send_message/create_parent_invitation kalıbı AYNEN). MEB
-- listesinin GERÇEK VERİSİ istemciden gelir (@shared/meb-calendar) — bu
-- fonksiyon yalnız kapı/idempotency/audit'ten sorumlu, listeyi kendi
-- İÇİNDE TUTMAZ (statik listenin tek kaynağı @shared kalır, DB'de ikinci
-- bir kopya YOK — "Tümünü Aktar" istemcide 14 kez bu RPC'yi çağırır).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.import_meb_event(p_org uuid, p_key text, p_title text, p_date date, p_type text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text := trim(p_title);
  v_key text := trim(p_key);
  v_event_id uuid;
begin
  -- ÜÇ KAPI 1: Rol.
  if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik (create_staff_invitation'daki abonelik_yok bloğunun
  -- BİREBİR aynısı — yalnız VARLIK kontrolü, sayaç yok).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_key = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_type not in ('veli_toplantisi','kayit_yenileme','okul_etkinligi','resmi_tatil','diger') then
    raise exception 'gecersiz_girdi';
  end if;

  -- İdempotent upsert: meb_key çakışmasında sessiz atlanır (partial unique
  -- index events_organization_id_meb_key_key ile aynı hedef/predicate).
  insert into events (organization_id, title, event_date, type, source, meb_key, created_by)
  values (p_org, v_title, p_date, p_type, 'meb', v_key, auth.uid())
  on conflict (organization_id, meb_key) where meb_key is not null do nothing
  returning id into v_event_id;

  if v_event_id is null then
    -- Çakışma: zaten aktarılmış — MEVCUT satırın id'si döner (idempotent),
    -- audit YAZILMAZ (yalnız gerçek insert'te — brief Adım 2 (6)).
    select id into v_event_id from events
     where organization_id = p_org and meb_key = v_key;
    return v_event_id;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'event.meb_imported', 'event', v_event_id,
          jsonb_build_object('meb_key', v_key, 'title', v_title, 'event_date', p_date, 'type', p_type));

  return v_event_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır; yeni tabloya dar
-- grant — kvkk_requests/media_items deseni, "grant all on ALL TABLES IN
-- SCHEMA public" YASAK).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.events to anon, authenticated, service_role;

revoke execute on function public.import_meb_event(uuid, text, text, date, text) from public;
grant execute on function public.import_meb_event(uuid, text, text, date, text) to authenticated, service_role;
