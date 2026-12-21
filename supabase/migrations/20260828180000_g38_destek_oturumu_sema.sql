-- G38 Task 1 (docs/plans/38-destek-oturumu.md) — destek oturumu (impersonation)
-- şeması: support_sessions. Spec:
-- docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md §3.5.
--
-- Yazma policy'si YOK — tüm yazma Task 4'ün DEFINER RPC'lerinden. Okuma policy'si
-- okulun KENDİ kartı içindir (owner + admin, org.settings). Platform admin'in
-- kendi oturumunu okuma yolu `get_my_support_session()` (Task 2) — bu tablodan
-- DOĞRUDAN okumaz (oturumsuzken current_org_ids() boş küme verir).
--
-- "Açık satır" (ended_at is null) ile "aktif oturum" (ended_at is null and
-- expires_at > now()) FARKLI kümelerdir; aradaki fark süresi dolmuş ama henüz
-- kapatılmamış satırdır. Partial unique index YALNIZ "açık" kümesini tekilleştirir;
-- admin_start_support_session (Task 4) süresi dolmuş açık satırları KENDİSİ kapatır,
-- böylece kullanıcıya ham 23505 sızmaz.
--
-- Etkin mod: yazma = write_decision = 'approved' (yalnız write_requested iken
-- mümkün — support_sessions_karar). `write_decision is distinct from 'approved'`
-- = salt-okuma; KARAR BEKLEYEN oturum da salt-okumadır (üç-değerli mantık tuzağı).
--
-- `reason` okula gösterilir; audit diff'ine ASLA girmez (§3.6).
--
-- Rollback:
--   drop table if exists public.support_sessions;
--   -- (mfa_aal2_kapisi ve support_sessions_select policy'leri tabloyla birlikte düşer)

create table support_sessions (
  organization_id uuid not null references organizations(id) on delete cascade,  -- İLK kolon
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  ended_by text check (ended_by in ('admin','school','expired','incident')),
  write_requested boolean not null default false,
  write_decision text check (write_decision in ('approved','rejected')),
  write_decided_at timestamptz,
  write_decided_by uuid references auth.users(id),
  reason text not null check (char_length(btrim(reason)) between 1 and 200),
  -- Süre tavanı SABİT 2 saat (parametre yok — spec §4). now() ile yazılır,
  -- clock_timestamp() DEĞİL: aynı ifadede started_at default'u da now() olduğu
  -- için `<=` sınırı tam sınırda geçer.
  constraint support_sessions_sure check (expires_at > started_at
                                          and expires_at <= started_at + interval '2 hours'),
  constraint support_sessions_bitis check ((ended_at is null) = (ended_by is null)),
  constraint support_sessions_karar check (
    (write_decision is null) = (write_decided_at is null)
    and (write_decision is null) = (write_decided_by is null)
    and (write_decision is null or write_requested))
);

-- Admin başına TEK açık satır (cakisma'nın DB seviyesindeki sigortası).
create unique index support_sessions_aktif_admin_idx
  on support_sessions (admin_id) where ended_at is null;
-- Okul kartının "bu okulda açık oturum var mı" bakışı.
create index support_sessions_aktif_org_idx
  on support_sessions (organization_id) where ended_at is null;
-- 20/gün kayan pencere sayımı + oturum geçmişi.
create index support_sessions_admin_baslangic_idx
  on support_sessions (admin_id, started_at desc);

alter table support_sessions enable row level security;

-- Okuma: yalnız kendi okulunun org.settings yetkilisi (owner + admin).
-- Yazma policy'si YOK — tüm yazma DEFINER RPC'lerden (Task 4).
create policy "support_sessions_select" on support_sessions
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- G25 zorunluluğu (20260817110000:26-31) — 66_mfa_aal_politika.sql'in kör-taraması
-- bu satır olmadan KIRMIZI döner (o dosya DEĞİŞTİRİLMEZ).
create policy mfa_aal2_kapisi on public.support_sessions
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- 68_g26_erisim_grant.sql TRUNCATE kör-taraması bu satırla yeşil kalır.
-- `service_role`a AÇIK grant YAZILMAZ (Supabase'in default privileges'ı zaten
-- verir — 89_g37_destek.sql:479-481 bunun kanıtı).
revoke all on table public.support_sessions from public, anon, authenticated;
grant select on table public.support_sessions to authenticated;
