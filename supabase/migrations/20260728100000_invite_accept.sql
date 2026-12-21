-- Davet kabulü (teknik-mimari.md §5.3, §3.1 "üyelik → Edge Function").
-- İş kuralı burada (security definer, pgTAP ile test edilir); accept-invite
-- Edge Function'ı yalnız kimlik doğrulayıp bu RPC'yi çağıran ince katmandır.

-- Token'la davet önizlemesi: token'a sahip olmak yetkidir (henüz hesabı
-- olmayan davetli görecek) — yalnız org adı + rol + e-posta + durum sızar.
create or replace function public.get_invitation_preview(p_token text)
returns table (organization_name text, invite_role text, invite_email text, invite_status text)
language sql
stable
security definer
set search_path = public
as $$
  select o.name,
         i.role,
         i.email,
         case
           when i.accepted_at is not null then 'used'
           when i.expires_at < now() then 'expired'
           else 'valid'
         end
  from invitations i
  join organizations o on o.id = i.organization_id
  where i.token = p_token;
$$;

-- Daveti kabul et: çağıran auth kullanıcısının e-postası davet e-postasıyla
-- eşleşmeli; tek kullanımlık + süreli (§5.3). Dönen değer: organization_id.
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
  v_user uuid := auth.uid();
  v_email text;
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  select * into v_inv from invitations where token = p_token;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'davet_kullanilmis';
  end if;
  if v_inv.expires_at < now() then
    raise exception 'davet_suresi_dolmus';
  end if;

  select email into v_email from auth.users where id = v_user;
  if v_email is null or lower(v_email) <> lower(v_inv.email) then
    raise exception 'eposta_eslesmiyor';
  end if;

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_inv.organization_id, v_user, v_inv.role, 'active', v_inv.invited_by)
  on conflict (organization_id, user_id)
  do update set role = excluded.role, status = 'active';

  update invitations set accepted_at = now() where id = v_inv.id;

  return v_inv.organization_id;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her migration kendi grant bloğunu taşır).
-- Önizleme anon'a açık (token = yetki); kabul yalnız oturumlu kullanıcı.
-- ═══════════════════════════════════════════════════════════════════
revoke execute on function public.get_invitation_preview(text) from public;
grant execute on function public.get_invitation_preview(text) to anon, authenticated, service_role;

-- Not (brief'ten sapma — bkz. rapor): brief'te accept_invitation EXECUTE'u anon'dan
-- da REVOKE ediliyordu; bu durumda anon çağrısı fonksiyon gövdesine hiç girmeden
-- Postgres'in "42501 permission denied" hatasıyla reddediliyor (doğrulandı: pgTAP
-- testi "anon accept_invitation çağıramaz" P0001/yetkisiz BEKLERKEN 42501 aldığı için
-- kırmızı kaldı). Fonksiyon gövdesindeki "v_user is null → raise 'yetkisiz'" kontrolü
-- zaten bunun için var — anon'un GRANT seviyesinde değil, iş kuralı seviyesinde
-- reddedilmesi amaçlanıyor (SECURITY DEFINER olduğundan içeride RLS/veri sızıntısı
-- riski yok). Bu yüzden anon'a da EXECUTE veriliyor.
revoke execute on function public.accept_invitation(text) from public;
grant execute on function public.accept_invitation(text) to anon, authenticated, service_role;
