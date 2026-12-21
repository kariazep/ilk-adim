-- 20260912100000_g46_contract_terms.sql — G46 Dalga A Görev A1.
-- Okulun kayıt sözleşmesine eklediği maddeler ("Özel Hususlar", K-G46-2/E5/E13): legal_texts
-- kalıbının (20260819100000_g26_riza_sema.sql:72-86) birebir kopyası, consent_type YOK.
-- Yazma yalnız save_contract_terms DEFINER RPC'si (save_legal_text :179-272 kalıbı; rol kapısı
-- org.settings). Kör-tarama bekçileri: 20260903100000_g45_evrak_katalog_sema.sql:60-86 AYNEN.
-- Spec: docs/superpowers/specs/2026-09-12-g46-belge-uretimi-design.md §4.1, §4.4.
--
-- ROLLBACK:
--   drop function if exists public.save_contract_terms(jsonb);
--   drop table if exists public.contract_terms;

create table public.contract_terms (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id              uuid primary key default gen_random_uuid(),
  surum           text not null,                 -- okulun kendi etiketi, ör. '2026-2027 v1'
  icerik          text not null,                 -- ek maddeler, düz metin (satır = madde)
  yayinlandi_at   timestamptz not null default now(),
  created_by      uuid not null references auth.users(id),
  created_at      timestamptz not null default now(),
  constraint contract_terms_org_id_unique unique (organization_id, id),
  constraint contract_terms_surum_unique unique (organization_id, surum),
  constraint contract_terms_surum_check  check (char_length(btrim(surum)) between 1 and 40),
  constraint contract_terms_icerik_check check (char_length(icerik) between 1 and 20000)
);
create index contract_terms_org_yayin_idx on public.contract_terms (organization_id, yayinlandi_at desc);

alter table public.contract_terms enable row level security;

-- Literal rol YAZILMAZ (86_g34 assert #12). Okuma: okul ayarı yetkisi (owner/admin).
create policy contract_terms_settings_select on public.contract_terms for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- Kör-tarama bekçisi 1/2: 66_mfa_aal_politika.sql assert #11
create policy mfa_aal2_kapisi on public.contract_terms as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Kör-tarama bekçisi 2/2: 90_g38_destek_oturumu.sql assert #53
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.contract_terms
  for each statement execute function public.destek_yazma_bekci();

-- Grant (G40): tablo "kimse erişemez" doğar; okuma authenticated'a açılır, yazma yalnız RPC.
revoke all on table public.contract_terms from public, anon, authenticated;
grant select on table public.contract_terms to authenticated;
grant select, insert, update, delete on table public.contract_terms to service_role;

-- ════════════════════════════════════════════════════════════════════
-- save_contract_terms(p jsonb) — yeni sürüm yayımlar; mevcut satır DÜZENLENMEZ.
-- Kapılar: biçim → rol (org.settings) → sınırlar (CHECK aynası; ham 23514 sızmaz) → mükerrer sürüm.
-- Abonelik kapısı YOK (save_legal_text ile aynı bilinçli duruş: okul ayarı, ürün özelliği değil).
-- ════════════════════════════════════════════════════════════════════
create function public.save_contract_terms(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_surum_raw jsonb := p->'surum';
  v_icerik_raw jsonb := p->'icerik';
  v_surum text;
  v_icerik text;
  v_id uuid;
begin
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  if v_surum_raw is null or jsonb_typeof(v_surum_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_surum := btrim(p->>'surum');
  if v_surum = '' or char_length(v_surum) > 40 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_icerik_raw is null or jsonb_typeof(v_icerik_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_icerik := btrim(p->>'icerik');
  if v_icerik = '' or char_length(v_icerik) > 20000 then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (select 1 from contract_terms where organization_id = v_org and surum = v_surum) then
    raise exception 'surum_mevcut';
  end if;

  begin
    insert into contract_terms (organization_id, surum, icerik, created_by)
    values (v_org, v_surum, v_icerik, auth.uid())
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'surum_mevcut';
  end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'contract_terms.published', 'contract_terms', v_id,
          jsonb_build_object('surum', v_surum, 'icerik_uzunluk', char_length(v_icerik)));

  return v_id;
end;
$$;

revoke all on function public.save_contract_terms(jsonb) from public, anon, authenticated;
grant execute on function public.save_contract_terms(jsonb) to authenticated, service_role;
