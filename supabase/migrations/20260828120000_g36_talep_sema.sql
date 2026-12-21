-- G36 Task 2 (docs/plans/36-talep-merkezi.md) — abonelik talep merkezi şeması:
-- subscription_requests tablosu + create_subscription_request RPC'si. Spec:
-- docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md §3-4.
--
-- K4 (DB seviyesinde tek pending): kısmi unique index (organization_id)
-- where status='pending' — subscriptions'ın kanıtlanmış kalıbı
-- (20260727214711_platform.sql:88). Yarışta unique_violation → 'zaten_var'
-- (admin_change_plan'ın 'cakisma' sarmalamasıyla AYNI teknik, farklı literal —
-- bu, kullanıcıya "bekleyen talebin zaten var" diye çevrilecek bir İŞ kuralı,
-- eşzamanlılık kazası değil).
--
-- ÜÇ KAPI'SIZ TASARIM (request_subscription_upgrade emsali AYNEN,
-- 20260804120000 başlık yorumu): abonelik_yok/ozellik_yok kapısı YOK — süresi
-- bitmiş org da talep açabilir (bu ekranın var olma sebebi). Rol kapısı G34
-- matris anahtarı role_can(...,'org.subscription') (20260827140000 emsali).
--
-- Platform admin'in bu tabloya DOĞRUDAN SELECT'i YOK (izolasyon sözleşmesi
-- aynen) — panel okuma yolu Task 3'ün bayrak-kapılı DEFINER RPC'si.
--
-- Rollback:
--   drop function if exists public.create_subscription_request(uuid, text, text, text);
--   drop table if exists public.subscription_requests;

create table subscription_requests (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references auth.users(id),
  type text not null check (type in ('upgrade','extend','downgrade','cancel')),
  target_plan_code text references plans(code),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending','resolved','rejected')),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  -- K2: hedef paket YALNIZ ve ZORUNLU olarak upgrade/downgrade'de (iki yönlü
  -- eşitlik: upgrade/downgrade ⇒ dolu, extend/cancel ⇒ null).
  constraint subscription_requests_target_check check (
    (type in ('upgrade','downgrade')) = (target_plan_code is not null)
  )
);

-- K4 — org başına en fazla BİR pending talep.
create unique index subscription_requests_tek_pending
  on subscription_requests (organization_id) where status = 'pending';

create index subscription_requests_org_idx on subscription_requests (organization_id, created_at);

alter table subscription_requests enable row level security;

-- Okuma: yalnız kendi org'unun abonelik yetkilisi (bugün owner —
-- role_can('org.subscription')). Yazma policy'si YOK — tüm yazma DEFINER RPC'lerden.
create policy "subscription_requests_select" on subscription_requests
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.subscription')
  );

-- G25 zorunluluğu (20260817110000:26-31) — bekçi zorlar (prereg emsali AYNEN).
create policy mfa_aal2_kapisi on public.subscription_requests
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

revoke all on table public.subscription_requests from public, anon, authenticated;
grant select on table public.subscription_requests to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- create_subscription_request — okul tarafı talep oluşturma. Dönüş: yeni
-- satırın id'si (istemci bugün kullanmaz, davranış kanıtı + gelecek kullanım).
-- Kapı sırası: org null (current_role bağımlılığı) → rol → girdi → insert.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_subscription_request(
  p_organization_id uuid,
  p_type text,
  p_target_plan_code text default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_type text := p_type;
  v_target text := nullif(btrim(coalesce(p_target_plan_code, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.subscription') then
    raise exception 'yetkisiz';
  end if;

  if v_type is null or v_type not in ('upgrade','extend','downgrade','cancel') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_type in ('upgrade','downgrade') then
    if v_target is null or not exists (select 1 from plans where code = v_target and is_active) then
      raise exception 'gecersiz_girdi';
    end if;
  elsif v_target is not null then
    raise exception 'gecersiz_girdi';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- K4 — kısmi unique index'e çarpan insert 'zaten_var' olur (yarışta da
  -- aynı sonuç; admin_change_plan'ın unique_violation sarmalaması emsali).
  begin
    insert into subscription_requests (organization_id, requested_by, type, target_plan_code, note)
    values (v_org, auth.uid(), v_type, v_target, v_note)
    returning subscription_requests.id into v_id;
  exception
    when unique_violation then
      raise exception 'zaten_var';
  end;

  -- Diff'e not YAZILMAZ (veri minimizasyonu — Global Kısıtlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription_request.created', 'subscription_request', v_id,
          jsonb_build_object('type', v_type, 'target_plan_code', v_target));

  return v_id;
end;
$$;

revoke execute on function public.create_subscription_request(uuid, text, text, text) from public;
revoke execute on function public.create_subscription_request(uuid, text, text, text) from anon;
grant execute on function public.create_subscription_request(uuid, text, text, text) to authenticated, service_role;
