-- G30 Faz 5/C — get_pending_counts'a "on_kayit" sayacı eklenir (YALNIZ
-- owner/admin dalına — K-C8, lottery.manage = owner/admin, 20260816100000:
-- 295). İmza DEĞİŞMEZ (p_org uuid, p_location uuid default null); TABAN
-- gövde 20260825140000_g30_dekont_sayaci.sql İLE BİREBİR AYNI — yalnız
-- owner/admin dalına v_on_kayit hesabı + jsonb_build_object'e 'on_kayit'
-- anahtarı eklendi. accounting/teacher/parent dallarına EKLENMEZ
-- (prereg_submissions_staff_select RLS'i zaten yalnız lottery.manage'e
-- açık — accounting/teacher bu tabloyu HİÇ GÖREMEZ).
--
-- ⚠ p_location süzgeci UYGULANMAZ: prereg_submissions'ta location_id
-- KOLONU YOK (kart §3 madde 13-EK dışı gerekçe — TASARIM KARARI 2'nin
-- doğal sonucu, başvuru henüz bir kampüse atanmamış "bekleme alanı"
-- kaydıdır). Diğer location_id'siz sayaçlarla (izin/uyari) AYNI ilke:
-- p_location ne olursa olsun org-geneli sayı döner.
--
-- GERİ ALMA:
--   -- 20260825140000_g30_dekont_sayaci.sql:12-272 gövdesini AYNEN geri
--   -- yükle (on_kayit ekinden ÖNCEki hâli) ve ACL bloğunu tekrar bas.

create or replace function public.get_pending_counts(p_org uuid, p_location uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_okunmamis_mesaj int;
  v_okunmamis_bulten int;
  v_bekleyen_onay int;
  v_dekont int;
  v_on_kayit int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
  -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_role <> 'parent' and p_location not in (select public.current_location_ids(p_org)) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- on_kayit — G30 Faz 5/C: bekleyen (status='yeni') ön-kayıt başvurusu
    -- sayısı. prereg_submissions'ta location_id YOK (dosya başı yorumu) →
    -- p_location BU SAYACI ASLA daraltmaz.
    select count(*) into v_on_kayit
    from prereg_submissions ps
    where ps.organization_id = p_org and ps.status = 'yeni' and ps.deleted_at is null;

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'dekont', v_dekont, 'on_kayit', v_on_kayit
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- G30 5/C: on_kayit sayacı teacher dalına EKLENMEZ (kart AYNEN —
    -- lottery.manage owner/admin dışını hiç kapsamıyor).
    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- G30 5/C: on_kayit sayacı accounting dalına EKLENMEZ (kart AYNEN).
    return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);

  elsif v_role = 'parent' then
    select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
    from (
      select count(m.id) filter (
        where m.sender_role = 'teacher'
          and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
      ) as cnt
      from message_threads t
      join messages m on m.thread_id = t.id
      where t.organization_id = p_org
        and t.child_id in (select public.current_guardian_child_ids())
      group by t.id
    ) x;

    select count(*) into v_okunmamis_bulten
    from daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
      and (p_location is null or b.location_id = p_location)
      and not exists (
        select 1 from bulletin_reads r
        where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
      );

    select count(*) into v_bekleyen_onay
    from children ch
    cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
    where ch.organization_id = p_org
      and ch.deleted_at is null
      and ch.id in (select public.current_guardian_child_ids())
      and not exists (
        select 1 from consents c
        where c.organization_id = p_org
          and c.subject_type = 'child'
          and c.subject_id = ch.id
          and c.consent_type = ct.consent_type
          and c.granted
          and c.revoked_at is null
      );

    -- G30 5/C: on_kayit sayacı parent dalına EKLENMEZ (veli kendi başvurusunu
    -- takip-kodu sorgulama yolu OLMADAN görmez — K-C3, ayrı bir konudur).
    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay
    );
  end if;

  return '{}'::jsonb;
end;
$$;

-- Yetkiler — üçlü-revoke kalıbı. service_role EKLENMEZ (bu RPC'yi hiçbir
-- Edge Function ÇAĞIRMAZ) — mevcut blokla BİREBİR AYNI.
revoke execute on function public.get_pending_counts(uuid, uuid) from public;
revoke execute on function public.get_pending_counts(uuid, uuid) from anon;
revoke execute on function public.get_pending_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_pending_counts(uuid, uuid) to authenticated;
