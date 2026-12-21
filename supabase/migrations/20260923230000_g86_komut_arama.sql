-- G86 Dalga A — komut kutusunun (⌘K) TEK birleşik arama RPC'si:
-- public.search_komut_kutusu(uuid,text[],uuid,text[]).
-- Plan: docs/superpowers/plans/2026-09-22-g86-kucuk-supurme.md §0 K1/K2 +
-- "Arayüzler" A-A/A-B sözleşmesi + "Dalga A — Sonnet-A". Kalıp:
-- 20260923220000_g85_import_staff.sql (rollback yorumu + üçlü revoke sırası),
-- current_role/role_can kapı sırası kalıbı AYNI dosyanın :71'i
-- (`role_can(coalesce(public.current_role(v_org), ''), '<izin>')`).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.search_komut_kutusu(uuid,text[],uuid,text[]);
--
-- MİMARİ KARAR — SECURITY INVOKER (varsayılan, `security definer` YAZILMAZ):
-- bu RPC bugünkü istemcinin BEŞ ayrı `supabase.rpc`/`select` çağrısının
-- (fetchChildrenPage/fetchGuardiansPage/fetchStaffMembers/fetchClasses/
-- fetchAnnouncements) yerini alıyor — o çağrılar PostgREST üzerinden
-- authenticated rolüyle, RLS'e TABİ çalışıyordu. INVOKER seçilerek AYNI
-- RLS kapıları (children_select/guardians_select/staff_members_*_select/
-- classes_select/announcements_select — hepsi org+lokasyon+rol duyarlı)
-- otomatik olarak korunur; DEFINER seçilseydi bu beş politika BYPASS
-- edilir ve fonksiyonun İÇİNDE elle yeniden yazılması gerekirdi (çifte
-- bakım riski). Fonksiyon içindeki `p_org`/`v_rol`/`p_location_id`
-- kapıları RLS'in ÜSTÜNE binen bir ikinci savunma katmanıdır (savunma
-- derinliği — RLS zaten hiç satır vermez ama açık kontrol net hata/BOS
-- sözleşmesi sağlar), RLS'in YERİNE GEÇMEZ.
--
-- Hata sözleşmesi: `raise exception` YOK — yetkisiz/kısa sorgu/üye-değil
-- durumlarında BOŞ sonuç (`BOS`, beş anahtarın hepsi '[]') döner; istemci
-- hata durumunu yalnız ağ/RLS hatasında görür (görev kartı "Arayüzler").
--
-- Kolonlar/kurallar bugünkü istemci davranışıyla (komut-kutusu.tsx eski
-- hâli, plan K1/K2) BİREBİR: öğrenci first_name/last_name (children,
-- deleted_at null, kampüs varsa location_id eşleşir); veli full_name/
-- phone/email (guardians, deleted_at null, KAMPÜSSÜZ — guardians'ta
-- location_id YOK); personel name (staff_members, deleted_at KOLONU YOK,
-- `active` süzgeci UYGULANMAZ — fetchStaffMembers bugün süzmüyor, parite);
-- sınıf name (classes, deleted_at null, kampüs); duyuru title (announcements,
-- deleted_at null, published_at not null, kampüs). Her bölüm sunucuda
-- `limit 5` (= KOMUT_ARAMA_TAVAN, packages/shared/src/komut-arama.ts).
--
-- like kaçışı: her varyant `\`→`\\`, `%`→`\%`, `_`→`\_` ile kaçırılır,
-- eşleşme `col ilike '%'||v||'%' escape '\'`. Türkçe İ/ı varyant üretimi
-- İSTEMCİDE kalır (`@shared/turkish-search` turkishSearchVariants) — bu
-- fonksiyon yalnız gelen diziyi kaçırır/eşleştirir (plan Küresel kısıtlar).

create function public.search_komut_kutusu(
  p_org uuid,
  p_varyantlar text[],
  p_location_id uuid default null,
  p_bolumler text[] default array['ogrenci','veli','personel','sinif','duyuru']
)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_rol text;
  v_var text[];
  v_bolumler text[];
  v_ogrenciler jsonb := '[]'::jsonb;
  v_veliler jsonb := '[]'::jsonb;
  v_personel jsonb := '[]'::jsonb;
  v_siniflar jsonb := '[]'::jsonb;
  v_duyurular jsonb := '[]'::jsonb;
  v_bos jsonb := jsonb_build_object(
    'ogrenciler', '[]'::jsonb, 'veliler', '[]'::jsonb, 'personel', '[]'::jsonb,
    'siniflar', '[]'::jsonb, 'duyurular', '[]'::jsonb);
begin
  -- Kapı 1: org zorunlu.
  if p_org is null then
    return v_bos;
  end if;

  -- Kapı 2: rol — üye değil/rol boş ya da parent -> BOS (kalıp: 20260923
  -- 220000_g85_import_staff.sql:71 role_can(coalesce(current_role,''),…);
  -- burada izin adı YOK, doğrudan rol karşılaştırılıyor çünkü bölüm
  -- başına farklı izin kapıları aşağıda AYRICA uygulanıyor).
  v_rol := coalesce(public.current_role(p_org), '');
  if v_rol = '' or v_rol = 'parent' then
    return v_bos;
  end if;

  -- Kapı 3: varyant normalizasyonu — trim, en az 2 karakter, en fazla 8
  -- tanesi (sıra korunur), like kaçışı. Sonuç boşsa -> BOS.
  select coalesce(array_agg(
           replace(replace(replace(s.raw, '\', '\\'), '%', '\%'), '_', '\_')
           order by s.ord
         ), '{}')
    into v_var
  from (
    select trim(x) as raw, ordinality as ord
    from unnest(coalesce(p_varyantlar, '{}'::text[])) with ordinality as u(x, ordinality)
    where length(trim(x)) >= 2
    order by ordinality
    limit 8
  ) s;

  if v_var = '{}'::text[] then
    return v_bos;
  end if;

  -- Kapı 4: bölümler (istemci açıkça null gönderirse de varsayılan beşli).
  v_bolumler := coalesce(p_bolumler, array['ogrenci','veli','personel','sinif','duyuru']);

  -- Öğrenci — parent zaten Kapı 2'de elendi, diğer roller açık.
  if 'ogrenci' = any(v_bolumler) then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_ogrenciler
    from (
      select c.id, c.first_name, c.last_name, c.status
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and (p_location_id is null or c.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where c.first_name ilike '%' || v || '%' escape '\'
             or c.last_name ilike '%' || v || '%' escape '\'
        )
      order by c.last_name, c.first_name
      limit 5
    ) t;
  end if;

  -- Veli — yalnız child.create (owner/admin); guardians'ta location_id YOK.
  if 'veli' = any(v_bolumler) and public.role_can(v_rol, 'child.create') then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_veliler
    from (
      select
        g.id,
        g.full_name,
        (select count(*)::int
           from child_guardians cg
           join children ch on ch.id = cg.child_id
          where cg.guardian_id = g.id
            and cg.organization_id = p_org
            and ch.deleted_at is null) as cocuk_sayisi
      from guardians g
      where g.organization_id = p_org
        and g.deleted_at is null
        and exists (
          select 1 from unnest(v_var) v
          where g.full_name ilike '%' || v || '%' escape '\'
             or coalesce(g.phone, '') ilike '%' || v || '%' escape '\'
             or coalesce(g.email, '') ilike '%' || v || '%' escape '\'
        )
      order by g.full_name
      limit 5
    ) t;
  end if;

  -- Personel — yalnız staff.manage (owner/admin); staff_members'ta
  -- deleted_at KOLONU YOK, `active` süzgeci de UYGULANMAZ (parite).
  if 'personel' = any(v_bolumler) and public.role_can(v_rol, 'staff.manage') then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_personel
    from (
      select s.id, s.name, s.role
      from staff_members s
      where s.organization_id = p_org
        and (p_location_id is null or s.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where s.name ilike '%' || v || '%' escape '\'
        )
      order by s.name
      limit 5
    ) t;
  end if;

  -- Sınıf — parent dışı herkese açık (Kapı 2'de zaten elendi).
  if 'sinif' = any(v_bolumler) then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_siniflar
    from (
      select cl.id, cl.name, cl.age_group, cl.academic_year
      from classes cl
      where cl.organization_id = p_org
        and cl.deleted_at is null
        and (p_location_id is null or cl.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where cl.name ilike '%' || v || '%' escape '\'
        )
      order by cl.name
      limit 5
    ) t;
  end if;

  -- Duyuru — parent dışı herkese açık; yalnız yayınlanmış (published_at
  -- not null) — taslak duyuru arama sonucuna asla sızmaz.
  if 'duyuru' = any(v_bolumler) then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_duyurular
    from (
      select a.id, a.title, a.published_at
      from announcements a
      where a.organization_id = p_org
        and a.deleted_at is null
        and a.published_at is not null
        and (p_location_id is null or a.location_id = p_location_id)
        and exists (
          select 1 from unnest(v_var) v
          where a.title ilike '%' || v || '%' escape '\'
        )
      order by a.published_at desc
      limit 5
    ) t;
  end if;

  return jsonb_build_object(
    'ogrenciler', v_ogrenciler,
    'veliler', v_veliler,
    'personel', v_personel,
    'siniflar', v_siniflar,
    'duyurular', v_duyurular
  );
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6; 95_g40_grant_paritesi.sql ölçer).
revoke all on function public.search_komut_kutusu(uuid,text[],uuid,text[]) from public, anon, authenticated;
grant execute on function public.search_komut_kutusu(uuid,text[],uuid,text[]) to authenticated;
