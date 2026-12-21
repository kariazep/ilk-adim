-- G34 (F8) — request_subscription_upgrade: matris-dışı literal 'owner' kapısı
-- SQL'de yaşayan bir matris anahtarına (`org.subscription`) bağlanır. Davranış
-- BİREBİR AYNI: org.subscription = ['owner'] (20260816100000_g24_uyari_sema.sql:284,
-- `when 'org.subscription' then p_role = 'owner'`) — bu migration bir kapsam
-- genişletmesi/daraltması DEĞİL, yalnız kapının İÇ UYGULAMASINI değiştirir (B3
-- consent-RPC emsali — 20260827130000_g34_consent_rpc_matris.sql). Kaynak: doküman
-- dökümü docs/audit/34-rol-sistemi.md F8, plan .superpowers/sdd/34-rol-sistemi/
-- gorev-D1-brief.md.
--
-- GERİ ALMA: aşağıdaki `create or replace function` bloğunu
-- 20260804120000_subscription_upgrade_request.sql:26-47'deki tanımla (kapı satırı
-- `if coalesce(public.current_role(v_org), '') <> 'owner' then`) değiştirerek çalıştırın.

create or replace function public.request_subscription_upgrade(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapı: G34 (F8) — literal 'owner' yerine matris anahtarı (davranış
  -- BİREBİR aynı: org.subscription = ['owner']). org.subscription artık
  -- SQL'de YAŞAYAN bir anahtardır.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.subscription') then
    raise exception 'yetkisiz';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription.upgrade_requested', 'organization', v_org, '{}'::jsonb);
end;
$$;

revoke execute on function public.request_subscription_upgrade(uuid) from public;
grant execute on function public.request_subscription_upgrade(uuid) to authenticated, service_role;
