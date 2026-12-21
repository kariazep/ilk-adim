-- G60b Dalga A Görev A1 — platform_announcements tablosu (global duyuru +
-- gerçek bakım kilidi) + 5 yeni RPC + destek_yazma_bekci()/destek_yazma_engelli()
-- bakım dalı + admin_audit_actions() +3 anahtar.
-- Spec: docs/superpowers/specs/2026-09-15-g60b-operator-araclari-design.md
-- §1.1, §2.1-§2.5, §2.8, §2.9. Plan: docs/superpowers/plans/2026-09-15-g60b-
-- operator-araclari.md "Dalga A".
--
-- Emsaller: bekçi gövdeleri (TABAN — SON tanım) 20260901120000_g43_bayrak_oturum.sql
-- (G43 Y5, 20260828200000_g38_yazma_bekci.sql DEĞİL — bkz. bölüm 7/8 başlığı);
-- yeni tabloya trigger bağlama 20260912100000_g46_contract_terms.sql; aal2
-- kapısı 20260901130000_g43_aal2_kapisi.sql:53-55; cast-sarma + keyset
-- 20260901180000_g43_p4_liste_imlec.sql; audit kataloğu SQL
-- 20260901160000_g43_davet_aksiyonlari.sql:207-231.
--
-- G40 (kalıcı, CLAUDE.md): yeni tablo "kimse erişemez" DOĞAR — hiçbir role
-- grant YOK, tüm erişim DEFINER RPC üzerinden. Her yeni fonksiyon üçlü revoke
-- (`public, anon, authenticated`) taşır.
--
-- ROLLBACK (ters sırada):
--   drop trigger if exists destek_yazma_bekci on public.platform_announcements;
--   drop trigger if exists set_updated_at on public.platform_announcements;
--   drop function if exists public.admin_log_export(jsonb);
--   drop function if exists public.admin_unpublish_platform_announcement(uuid);
--   drop function if exists public.admin_save_platform_announcement(jsonb);
--   drop function if exists public.admin_list_platform_announcements(jsonb);
--   drop function if exists public.get_active_platform_announcements(text);
--   drop index if exists public.platform_announcements_aktif_idx;
--   drop policy mfa_aal2_kapisi on public.platform_announcements;
--   drop table if exists public.platform_announcements;
--   -- destek_yazma_bekci()/destek_yazma_engelli(): 20260901120000_g43_bayrak_oturum.sql
--   -- (G43 Y5 — SON tanım, 20260828200000 DEĞİL) gövdelerini (bakım dalı OLMADAN)
--   -- AYNEN geri uygula.
--   -- admin_audit_actions(): 20260901160000_g43_davet_aksiyonlari.sql:207-231
--   -- tanımını (21 anahtar, +3 OLMADAN) AYNEN geri uygula.

-- ════════════════════════════════════════════════════════════════════
-- 1. platform_announcements — organization_id YOK (platform tablosu).
-- ════════════════════════════════════════════════════════════════════

create table public.platform_announcements (
  id             uuid primary key default gen_random_uuid(),
  baslik         text not null check (char_length(baslik) between 1 and 120),
  metin          text not null check (char_length(metin) between 1 and 1000),
  tur            text not null check (tur in ('bilgi','uyari','bakim')),
  hedef          text not null check (hedef in ('tumu','personel','veli')),
  baslangic      timestamptz not null,
  bitis          timestamptz,
  yayinda        boolean not null default true,
  created_by     uuid references auth.users(id) on delete set null,
  updated_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (bitis is null or bitis > baslangic),
  -- 72 saat sınırı YALNIZ bakım türü için; bilgi/uyarı istenen süre kadar.
  check (tur <> 'bakim' or (bitis is not null and bitis <= baslangic + interval '72 hours'))
);

-- RLS açık, hiçbir role grant YOK (G40 — "kimse erişemez" doğar).
alter table public.platform_announcements enable row level security;

-- Kör-tarama bekçisi (66_mfa_aal_politika.sql assert #11): RLS açık HER public
-- tabloda mfa_aal2_kapisi RESTRICTIVE politikası aranır. Bu tabloya hiçbir role
-- grant YOK (G40) — politika yalnız bekçi değişmezini karşılar, erişim yolu
-- değişmez: tüm okuma/yazma DEFINER RPC üzerinden.
create policy mfa_aal2_kapisi on public.platform_announcements as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

create index platform_announcements_aktif_idx
  on public.platform_announcements (baslangic, bitis) where yayinda;

create trigger set_updated_at before update on public.platform_announcements
  for each row execute function public.set_updated_at();

-- Kör-tarama bekçisi (G38 konvansiyonu — 20260912100000_g46_contract_terms.sql
-- emsali): CREATE TRIGGER anında destek_yazma_bekci() HENÜZ eski gövdesiyle
-- (bakım dalı YOK) mevcut — aynı fonksiyon nesnesi aşağıda CREATE OR REPLACE
-- ile güncellenince trigger otomatik yeni gövdeyi kullanır (oid değişmez).
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.platform_announcements
  for each statement execute function public.destek_yazma_bekci();

-- ════════════════════════════════════════════════════════════════════
-- 2. get_active_platform_announcements — kimliksiz DEFINER RPC (Y2).
--    Kişisel veri YOK (created_by/updated_by dönmez). `stable`.
-- ════════════════════════════════════════════════════════════════════

create function public.get_active_platform_announcements(p_hedef text default 'tumu')
returns table (
  id        uuid,
  baslik    text,
  metin     text,
  tur       text,
  hedef     text,
  baslangic timestamptz,
  bitis     timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_hedef is null or p_hedef not in ('tumu','personel','veli') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select a.id, a.baslik, a.metin, a.tur, a.hedef, a.baslangic, a.bitis
  from platform_announcements a
  where a.yayinda
    and a.baslangic <= now()
    and (a.bitis is null or a.bitis > now())
    and (a.hedef = 'tumu' or a.hedef = p_hedef)
  order by case a.tur when 'bakim' then 0 when 'uyari' then 1 else 2 end, a.baslangic desc
  limit 10;
end;
$$;

revoke all on function public.get_active_platform_announcements(text) from public, anon, authenticated;
grant execute on function public.get_active_platform_announcements(text) to anon, authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_list_platform_announcements — 50+1 keyset (KAPI sırası: bayrak →
--    p null → durum → imleç cast-sarma dörtlüsü, 20260901180000 kalıbı).
--    ⚠ `p` jsonb parametre adı — profiles alias'ı `p2` (gölgeleme KOPYALANMAZ).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_list_platform_announcements(p jsonb)
returns table (
  id               uuid,
  baslik           text,
  metin            text,
  tur              text,
  hedef            text,
  baslangic        timestamptz,
  bitis            timestamptz,
  yayinda          boolean,
  created_at       timestamptz,
  updated_at       timestamptz,
  created_by_email text,
  daha_var         boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı.
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, varsayılan 'aktif'.
  v_durum := coalesce(p->>'durum', 'aktif');
  if v_durum not in ('aktif','planli','gecmis','tumu') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: imleç çifti — cast-sarma dörtlüsü (20260901180000 kalıbı AYNEN).
  begin
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select
    a.id, a.baslik, a.metin, a.tur, a.hedef, a.baslangic, a.bitis, a.yayinda,
    a.created_at, a.updated_at, u.email::text,   -- auth.users.email varchar(255) -> text (42804 cast-sarma)
    (count(*) over ()) > 50            -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    select a2.*
    from platform_announcements a2
    where (
        v_durum = 'tumu'
        or (v_durum = 'aktif'  and a2.yayinda and a2.baslangic <= now() and (a2.bitis is null or a2.bitis > now()))
        or (v_durum = 'planli' and a2.yayinda and a2.baslangic > now())
        or (v_durum = 'gecmis' and (not a2.yayinda or (a2.bitis is not null and a2.bitis <= now())))
      )
      and (v_imlec_ts is null or (a2.baslangic, a2.id) < (v_imlec_ts, v_imlec_id))
    order by a2.baslangic desc, a2.id desc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) a
  left join auth.users u on u.id = a.created_by
  order by a.baslangic desc, a.id desc
  limit 50;
end;
$$;

revoke all on function public.admin_list_platform_announcements(jsonb) from public, anon, authenticated;
grant execute on function public.admin_list_platform_announcements(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_save_platform_announcement — KAPI sırası: bayrak → aal2 → girdi →
--    id kontrolü → insert/update → audit.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_save_platform_announcement(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_baslik text;
  v_metin text;
  v_tur text;
  v_hedef text;
  v_baslangic timestamptz;
  v_bitis timestamptz;
  v_eski_yayinda boolean;
  v_guncelleme boolean;
begin
  -- KAPI 1: platform bayrağı.
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: aal2 (MFA — çok faktörlü doğrulama). 20260901130000:53-55 AYNEN.
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 3: girdi.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  v_baslik := p->>'baslik';
  if v_baslik is null or char_length(v_baslik) < 1 or char_length(v_baslik) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_metin := p->>'metin';
  if v_metin is null or char_length(v_metin) < 1 or char_length(v_metin) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;

  v_tur := p->>'tur';
  if v_tur is null or v_tur not in ('bilgi','uyari','bakim') then
    raise exception 'gecersiz_girdi';
  end if;

  v_hedef := p->>'hedef';
  if v_hedef is null or v_hedef not in ('tumu','personel','veli') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_baslangic := nullif(p->>'baslangic','')::timestamptz;
    v_bitis := nullif(p->>'bitis','')::timestamptz;
    v_id := nullif(p->>'id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_baslangic is null then
    raise exception 'gecersiz_girdi';
  end if;

  if v_bitis is not null and v_bitis <= v_baslangic then
    raise exception 'gecersiz_girdi';
  end if;

  if v_tur = 'bakim' and (v_bitis is null or v_bitis > v_baslangic + interval '72 hours') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: id verilmişse var olmalı ve yayından kaldırılmamış olmalı.
  if v_id is not null then
    select yayinda into v_eski_yayinda from platform_announcements where id = v_id;
    if not found then
      raise exception 'bulunamadi';
    end if;
    if v_eski_yayinda = false then
      raise exception 'gecersiz_durum';
    end if;

    v_guncelleme := true;
    update platform_announcements
    set baslik = v_baslik, metin = v_metin, tur = v_tur, hedef = v_hedef,
        baslangic = v_baslangic, bitis = v_bitis, updated_by = auth.uid()
    where id = v_id;
  else
    v_guncelleme := false;
    insert into platform_announcements (baslik, metin, tur, hedef, baslangic, bitis, created_by)
    values (v_baslik, v_metin, v_tur, v_hedef, v_baslangic, v_bitis, auth.uid())
    returning id into v_id;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'platform.announcement_published', 'platform_announcement', v_id,
          jsonb_build_object('tur', v_tur, 'hedef', v_hedef, 'baslangic', v_baslangic,
                              'bitis', v_bitis, 'guncelleme', v_guncelleme));

  return v_id;
end;
$$;

revoke all on function public.admin_save_platform_announcement(jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_platform_announcement(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_unpublish_platform_announcement — bakım erken biter (bitis =
--    least(bitis, now())).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_unpublish_platform_announcement(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yayinda boolean;
  v_tur text;
  v_hedef text;
begin
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_id is null then
    raise exception 'bulunamadi';
  end if;

  select yayinda, tur, hedef into v_yayinda, v_tur, v_hedef
  from platform_announcements where id = p_id;

  if not found then
    raise exception 'bulunamadi';
  end if;

  if v_yayinda = false then
    raise exception 'gecersiz_durum';
  end if;

  update platform_announcements
  set yayinda = false,
      bitis = least(coalesce(bitis, now()), now()),
      updated_by = auth.uid()
  where id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'platform.announcement_unpublished', 'platform_announcement', p_id,
          jsonb_build_object('tur', v_tur, 'hedef', v_hedef));
end;
$$;

revoke all on function public.admin_unpublish_platform_announcement(uuid) from public, anon, authenticated;
grant execute on function public.admin_unpublish_platform_announcement(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 6. admin_log_export — YALNIZ bayrak kapısı (okuma eylemi, aal2 YOK). Tek
--    iş: audit satırı (K3 ruhu — kayıtsız export yok, çağıran taraf log
--    başarısızsa dosyayı indirmez).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_log_export(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liste text;
  v_satir int;
  v_filtre jsonb;
begin
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p is null then raise exception 'gecersiz_girdi'; end if;

  v_liste := p->>'liste';
  if v_liste is null or v_liste not in ('okullar','talepler','denetim') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_satir := nullif(p->>'satir_sayisi','')::int;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_satir is null or v_satir < 0 or v_satir > 2000 then
    raise exception 'gecersiz_girdi';
  end if;

  v_filtre := coalesce(p->'filtre', '{}'::jsonb);
  if jsonb_typeof(v_filtre) <> 'object' or pg_column_size(v_filtre) > 1024 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'platform.export', v_liste, null,
          jsonb_build_object('filtre', v_filtre, 'satir_sayisi', v_satir));
end;
$$;

revoke all on function public.admin_log_export(jsonb) from public, anon, authenticated;
grant execute on function public.admin_log_export(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 7. destek_yazma_bekci() — create or replace. ⚠ TABAN 20260828200000 DEĞİL
--    — o gövde 20260901120000_g43_bayrak_oturum.sql (G43 Y5) tarafından
--    SÜPÜRÜLMÜŞ: oturum SELECT'inin WHERE'ine `and (select p.is_platform_admin
--    from profiles p where p.id = v_uid)` eklenmişti (bayrağı geri alınmış
--    eski admin'in AÇIK KALMIŞ satırı artık salt_okuma/destek_oturumu_yasak
--    tetiklemesin diye). Taban BUDUR (20260901120000:35-52) + bakım dalı
--    (`if v_uid is null` satırından SONRA, destek oturumu sorgusundan ÖNCE
--    — spec §2.8). 20260828200000'in AYNEN kopyalanması bu G43 Y5
--    düzeltmesini SİLERDİ (92_g43_guvenlik_cekirdegi.sql C3 regresyonuyla
--    yakalandı — bayraksız kullanıcının elle bırakılmış açık oturumu
--    yeniden salt_okuma tetikler hâle gelirdi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_bekci()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_salt boolean;
begin
  if v_uid is null then return null; end if;               -- service_role / cron: sıfır maliyet
  if exists (select 1 from platform_announcements a
              where a.yayinda and a.tur = 'bakim' and a.baslangic <= now() and a.bitis > now())
     and not coalesce((select pr.is_platform_admin from profiles pr where pr.id = v_uid), false) then
    raise exception 'bakim_modu';                          -- K5: platform admin muaf
  end if;
  select (s.write_decision is distinct from 'approved') into v_salt   -- NULL-güvenli
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
     and (select p.is_platform_admin from profiles p where p.id = v_uid)  -- G43 Y5: bayraksızı tetiklemez
   limit 1;
  if not found then return null; end if;                    -- aktif oturum yok
  v_salt := coalesce(v_salt, true);                         -- savunma satırı
  if tg_table_name in ('organization_members','invitations','subscriptions',
                       'subscription_requests','plans','user_locations',
                       'retention_policies','purge_queue','legal_texts') then
    raise exception 'destek_oturumu_yasak';                 -- kara liste: her iki modda
  end if;
  if v_salt then raise exception 'salt_okuma'; end if;
  return null;                                              -- yazma modu: geç
end $$;

revoke execute on function public.destek_yazma_bekci() from public;
revoke execute on function public.destek_yazma_bekci() from anon;
revoke execute on function public.destek_yazma_bekci() from authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 8. destek_yazma_engelli() — create or replace. Taban AYNI şekilde
--    20260901120000:57-71 (G43 Y5 WHERE eklemesi DAHİL, 20260828200000 DEĞİL)
--    + aynı bakım dalında `return true` (destek_yazma_bekci()'nin `bakim_modu`
--    exception'ıyla AYNI koşulu paylaşır — burada exception DEĞİL, boolean).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_engelli()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_salt boolean;
begin
  if v_uid is null then return false; end if;
  if exists (select 1 from platform_announcements a
              where a.yayinda and a.tur = 'bakim' and a.baslangic <= now() and a.bitis > now())
     and not coalesce((select pr.is_platform_admin from profiles pr where pr.id = v_uid), false) then
    return true;
  end if;
  select (s.write_decision is distinct from 'approved') into v_salt
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
     and (select p.is_platform_admin from profiles p where p.id = v_uid)  -- G43 Y5: bayraksızı tetiklemez
   limit 1;
  if not found then return false; end if;
  return coalesce(v_salt, true);
end $$;

revoke execute on function public.destek_yazma_engelli() from public;
revoke execute on function public.destek_yazma_engelli() from anon;
revoke execute on function public.destek_yazma_engelli() from authenticated;
grant  execute on function public.destek_yazma_engelli() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 9. admin_audit_actions() — create-or-replace, 21 → 24 anahtar. SON tanım
--    20260901160000_g43_davet_aksiyonlari.sql:207-231'in BİREBİR kopyası +
--    sona 3 anahtar. `set search_path` YAZILMAZ, IMMUTABLE KORUNUR (91_g39
--    bekçileri). ACL create-or-replace ile KORUNUR, ayrıca yazılmaz.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export'
  ]::text[];
$$;
