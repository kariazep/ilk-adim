-- G83-A — T1 veli davetini yenile: resend_parent_invitation. Kaynak: docs/
-- superpowers/plans/2026-09-22-g83-eposta-kanal-bagimsiz.md §0 K1, "Dalga A —
-- Sonnet-A" Adım 1. Kapı sırası create_parent_invitation (20260805110000_
-- veli_portali_rpc.sql:1119-1174) ile AYNI (org.admin); gövde deseni
-- resend_staff_invitation (20260808130000_merkez_rpc_uyelik.sql:166-200) ile
-- AYNI (yeni token + expires_at + invitation.resent audit) — TEK fark: bekleyen
-- davet SATIR ARAMASI guardian_id + accepted_at is null ile yapılır (personel
-- sürümü invitation_id parametresiyle doğrudan satırı bulur; veli sürümü
-- guardian_id parametresiyle EN SON bekleyen daveti bulur — süresi dolmuş olsa
-- da bekleyen sayılır, expires_at kontrolü YOK, KASITLI: K1 "yenilenir").
--
-- ════════════════════════════════════════════════════════════════════
-- ROLLBACK
-- ════════════════════════════════════════════════════════════════════
--   drop function if exists public.resend_parent_invitation(uuid, uuid);

-- ════════════════════════════════════════════════════════════════════
-- 1. resend_parent_invitation(p_org uuid, p_guardian_id uuid) — YENİ. Kapı
--    sırası: yetkisiz (org.admin) → gecersiz_girdi (veli yok/silinmiş/başka
--    org) → zaten_bagli (guardians.user_id dolu) → davet_bulunamadi (bekleyen
--    [accepted_at null] davet yok — süresi dolmuş olsa da bekleyen sayılır) →
--    yeni token + expires_at + audit invitation.resent (diff {email,
--    guardian_id}, resend_staff_invitation İLE AYNI aksiyon adı — okul-içi
--    yenileme, platform panelinden yenileme invitation.platform_resent İLE
--    KARIŞTIRILMAZ, katalogda ikisi de AYRI anahtar).
-- ════════════════════════════════════════════════════════════════════

create function public.resend_parent_invitation(p_org uuid, p_guardian_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_g guardians%rowtype;
  v_inv invitations%rowtype;
  v_token text;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  select * into v_g from guardians
   where id = p_guardian_id and organization_id = p_org and deleted_at is null;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_g.user_id is not null then
    raise exception 'zaten_bagli';
  end if;

  select * into v_inv from invitations
   where organization_id = p_org and guardian_id = p_guardian_id and accepted_at is null
   order by created_at desc
   limit 1;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  update invitations
     set token = v_token, expires_at = now() + interval '7 days'
   where id = v_inv.id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'invitation.resent', 'invitation', v_inv.id,
          jsonb_build_object('email', v_inv.email, 'guardian_id', p_guardian_id));

  return jsonb_build_object('invitation_id', v_inv.id, 'token', v_token, 'email', v_inv.email);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. ACL — G40 üçlü revoke + authenticated'e grant (kapı gövdede: org.admin).
-- ════════════════════════════════════════════════════════════════════

revoke all on function public.resend_parent_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.resend_parent_invitation(uuid, uuid) to authenticated;
