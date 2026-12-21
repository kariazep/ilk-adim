-- G67-A/1 — org-düzeyi cari akademik yıl otoritesi. Spec `docs/superpowers/
-- specs/2026-09-17-g67-akademik-yil-devri-design.md` §3.1; plan `docs/
-- superpowers/plans/2026-09-17-g67-akademik-yil-devri.md` "Dalga A".
--
-- Bu migration YALNIZ `organization_settings` tablosunu + `save_organization_
-- settings` RPC'sini ekler. `academic_year_rollovers` tablosu + üç RPC (get_
-- rollover_roster / save_academic_year_rollover / apply_academic_year_
-- rollover) AYRI bir migration'dır (`20260917150000_g67_yil_devri.sql`,
-- Sonnet-B) — o migration BU tabloya (`organization_settings`) upsert yazar,
-- kolon adları/tipleri burada SABİTLENDİĞİ için DEĞİŞTİRİLEMEZ (arayüz
-- sözleşmesi, görev kartı).
--
-- İSKELET: `20260825150000_g30_on_kayit_sema.sql` (prereg_settings DDL +
-- set_updated_at trigger + RLS/policy/mfa_aal2_kapisi/revoke-grant bloğu,
-- satır 87-110 ve 202-243) + `20260825180000_g30_on_kayit_ayar_rpc.sql`
-- (save_prereg_settings: kapı sırası, jsonb okuma, upsert, audit, üçlü
-- revoke).
--
-- TASARIM KARARI — RLS select TÜM okul üyelerine açık (role_can DEĞİL,
-- `current_role(organization_id) is not null`): cari akademik yıl, sınıf
-- formu / kura dönemi varsayılanı gibi TÜM rollerin (teacher dahil) ihtiyaç
-- duyduğu salt-okunur bir ortam bilgisidir — prereg_settings'in `lottery.
-- manage` kısıtlı select'inden BİLİNÇLİ olarak FARKLIDIR (görev kartı §
-- arayüzler). Yazma yalnız owner/admin (`org.settings`, RPC içinde).
--
-- TASARIM KARARI — RPC'de abonelik/özellik kapısı YOK (spec'in hata kodu
-- listesi `yetkisiz` + `gecersiz_girdi` ile sınırlıdır; save_prereg_
-- settings'teki `abonelik_yok`/`ozellik_yok` kapıları burada KASITLI
-- olarak YOKTUR — akademik yıl otoritesi herhangi bir ürün özelliğine
-- bağlı değildir).
--
-- G40 grant modeli (KAPALI) — tablo "kimse erişemez" doğar, açıkça grant
-- edilir; fonksiyon PUBLIC EXECUTE ile doğar, üçlü revoke ZORUNLUDUR
-- (CLAUDE.md G40 maddesi).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.save_organization_settings(uuid, jsonb);
--   drop table if exists public.organization_settings;

create table public.organization_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  current_academic_year text not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  constraint organization_settings_year_check check (
    current_academic_year ~ '^\d{4}-\d{4}$'
    and (split_part(current_academic_year, '-', 2)::int = split_part(current_academic_year, '-', 1)::int + 1)
  )
);

create trigger set_updated_at before update on public.organization_settings
  for each row execute function public.set_updated_at();

alter table public.organization_settings enable row level security;

-- Okulun TÜM üyeleri okur (role_can DEĞİL — yukarıdaki TASARIM KARARI).
create policy "organization_settings_uye_select" on public.organization_settings
  for select using (
    public.current_role(organization_id) is not null
  );

-- ⚠ G25 ZORUNLULUĞU (20260817110000:26-31) — bekçi 66 zorlar.
create policy mfa_aal2_kapisi on public.organization_settings
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar — DO döngüsü yalnız 20260828200000'den ÖNCEki tabloları kapsadı;
-- SONRAKİ her yeni tablo bu trigger'ı KENDİ migration'ında bağlar).
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.organization_settings
  for each statement execute function public.destek_yazma_bekci();

-- Yazma policy'si YOK (yalnız RPC). anon HİÇBİR hak ALMAZ.
revoke all on table public.organization_settings from public, anon, authenticated;
grant select on table public.organization_settings to authenticated;
grant all on table public.organization_settings to service_role;

-- ════════════════════════════════════════════════════════════════════
-- save_organization_settings(p_org uuid, p jsonb) — owner/admin
-- (`org.settings`). İki kapı: yetkisiz → gecersiz_girdi. Upsert + audit.
-- ════════════════════════════════════════════════════════════════════

create function public.save_organization_settings(p_org uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_eski text;
  v_yeni text;
begin
  -- Kapı 1: yetkisiz.
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 2: girdi — desen + ardışıklık (prereg_settings/save_application'ın
  -- period kapısıyla AYNI biçim, save_prereg_settings:100-106 BİREBİR).
  v_yeni := nullif(trim(coalesce(p->>'current_academic_year', '')), '');
  if v_yeni is null or v_yeni !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_yeni from 6 for 4))::int <> (substring(v_yeni from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  select current_academic_year into v_eski
  from organization_settings
  where organization_id = p_org
  for update;

  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (p_org, v_yeni, auth.uid())
  on conflict (organization_id) do update set
    current_academic_year = excluded.current_academic_year,
    updated_by = excluded.updated_by,
    updated_at = now();

  -- Audit diff PII TAŞIMAZ — yalnız eski/yeni yıl.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'org.settings_updated', 'organization', p_org,
          jsonb_build_object('current_academic_year_eski', v_eski, 'current_academic_year_yeni', v_yeni));

  return jsonb_build_object('current_academic_year', v_yeni);
end;
$$;

revoke execute on function public.save_organization_settings(uuid, jsonb) from public;
revoke execute on function public.save_organization_settings(uuid, jsonb) from anon;
revoke execute on function public.save_organization_settings(uuid, jsonb) from authenticated;
grant  execute on function public.save_organization_settings(uuid, jsonb) to authenticated;
