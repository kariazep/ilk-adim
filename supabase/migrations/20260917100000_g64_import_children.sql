-- G64 Dalga A — öğrenci toplu içe aktarma: public.import_children(jsonb).
-- Spec: docs/superpowers/specs/2026-09-16-g64-ogrenci-toplu-ice-aktarma-design.md §3.
-- Geri alma (rollback):
--   drop function if exists public.import_children(jsonb);
--
-- Tek transaction'lı toplu yazma (K3 hepsi-ya-hiç). `dry_run=true` HİÇBİR ŞEY
-- yazmaz (önizleme); `dry_run=false` 'yeni' satırları mevcut
-- public.upsert_child_with_guardians(jsonb) ile İÇERİDEN yazar — çocuk/veli/
-- kardeş tekilleştirme/kota advisory lock/child.created denetim kaydı o
-- fonksiyonda yaşar, BURADA YENİDEN YAZILMAZ — ve TEK özet 'child.imported'
-- kaydı bırakır (diff yalnız sayılar: veri minimizasyonu). Herhangi bir raise
-- tümünü geri alır. Kapı sırası: yetki → şekil/tavan → satır çözümleri → kota.
-- Fail-closed: coalesce(current_role) (Aşama 7 dersi); `not in (select` YOK;
-- erişilemeyen kampüsün sınıfı "yok" sayılır (sızdırmaz). Sınıf adı okul
-- içinde tekil DEĞİL: 'Ad' tek eşleşme ister, 'Ad [2026-2027]' biçimi dönem
-- ayırır. PostgreSQL'de min(uuid) YOK → (array_agg(id))[1].

create or replace function public.import_children(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  v_n int;
  v_row jsonb;
  v_idx int;
  v_first text; v_last text; v_birth_text text; v_birth date; v_gender text; v_class_ref text;
  v_ref_name text; v_ref_year text; v_ref_match text[];
  v_class_id uuid; v_class_count int;
  v_guardians jsonb; v_g jsonb;
  v_g_count int; v_primary_count int; v_legal_count int;
  v_phone_norm text; v_gname text;
  v_durum text; v_kod text; v_uyari text; v_mevcut_ad text;
  v_cok_kampuslu boolean;
  v_sonuc jsonb[] := '{}';
  v_durumlar text[] := '{}';
  v_class_ids uuid[] := '{}';
  v_keys text[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_limit int; v_aktif int; v_kalan int;
begin
  if v_org is null then raise exception 'gecersiz_girdi'; end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  select count(*) > 1 into v_cok_kampuslu
  from locations where organization_id = v_org and is_active;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    v_durum := 'yeni'; v_kod := null; v_uyari := null; v_mevcut_ad := null; v_class_id := null; v_birth := null;
    if coalesce(jsonb_typeof(v_row->'child'), '') <> 'object' or coalesce(jsonb_typeof(v_row->'guardians'), '') <> 'array' then
      raise exception 'gecersiz_girdi';   -- coalesce: anahtar yoksa jsonb_typeof NULL döner, NULL <> … NULL'a çöker (fail-closed)
    end if;
    v_first := trim(coalesce(v_row->'child'->>'first_name', ''));
    v_last := trim(coalesce(v_row->'child'->>'last_name', ''));
    v_birth_text := nullif(trim(coalesce(v_row->'child'->>'birth_date', '')), '');
    v_gender := nullif(trim(coalesce(v_row->'child'->>'gender', '')), '');
    v_class_ref := nullif(regexp_replace(trim(coalesce(v_row->'child'->>'class_ref', '')), '\s+', ' ', 'g'), '');
    v_guardians := v_row->'guardians';

    -- (a) alan biçimleri — iç RPC kapılarının erken aynası; tarih 22007/22008 sızdırmaz (G21 üslubu)
    if v_birth_text is not null then
      begin
        v_birth := v_birth_text::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        v_birth := null;
      end;
    end if;
    select count(*),
           count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
           count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
      into v_g_count, v_primary_count, v_legal_count
      from jsonb_array_elements(v_guardians) as g;
    if length(v_first) < 2 or length(v_last) < 2 or v_birth is null or v_birth > current_date
       or (v_gender is not null and v_gender not in ('female', 'male', 'unspecified'))
       or v_g_count < 1 or v_g_count > 2 or v_primary_count <> 1 or v_legal_count < 1
       or exists (
         select 1 from jsonb_array_elements(v_guardians) as g
         where length(trim(coalesce(g->>'full_name', ''))) < 3
            or length(regexp_replace(coalesce(g->>'phone', ''), '\D', '', 'g')) < 10
            or coalesce(g->>'relation', '') not in ('anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'))
       or (v_g_count = 2 and regexp_replace(coalesce(v_guardians->0->>'phone', ''), '\D', '', 'g')
                           = regexp_replace(coalesce(v_guardians->1->>'phone', ''), '\D', '', 'g'))
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (b) sınıf çözümü: 'Ad' ya da 'Ad [yıl]'; erişilebilir kampüs (current_location_ids) — aksi "yok"
    if v_durum <> 'hata' and v_class_ref is not null then
      v_ref_match := regexp_match(v_class_ref, '^(.+) \[([^\]]+)\]$');
      if v_ref_match is null then
        v_ref_name := lower(v_class_ref); v_ref_year := null;
      else
        v_ref_name := lower(v_ref_match[1]); v_ref_year := v_ref_match[2];
      end if;
      select count(*), (array_agg(c.id))[1] into v_class_count, v_class_id
      from classes c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(regexp_replace(trim(c.name), '\s+', ' ', 'g')) = v_ref_name
        and (v_ref_year is null or c.academic_year = v_ref_year)
        and c.location_id in (select public.current_location_ids(v_org));
      if v_class_count = 0 then
        v_durum := 'hata'; v_kod := 'sinif_bulunamadi'; v_class_id := null;
      elsif v_class_count > 1 then
        v_durum := 'hata'; v_kod := 'sinif_belirsiz'; v_class_id := null;
      end if;
    end if;

    -- (c) çok kampüslü okulda sınıfsız satır: kampüs sınıftan türer (children.location_id NOT NULL)
    if v_durum <> 'hata' and v_class_id is null and v_cok_kampuslu then
      v_durum := 'hata'; v_kod := 'kampus_gerekli';
    end if;

    -- (d) zaten kayıtlı (K2): ad + soyad + doğum tarihi, harf duyarsız, silinmemiş
    if v_durum <> 'hata' and exists (
      select 1 from children c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(trim(c.first_name)) = lower(v_first)
        and lower(trim(c.last_name)) = lower(v_last)
        and c.birth_date = v_birth)
    then
      v_durum := 'zaten_kayitli';
    end if;

    -- (f) veli uyarısı: aynı normalize telefon, farklı ad → mevcut kayıt kullanılacak (kardeş tekilleştirme)
    if v_durum <> 'hata' then
      for v_g in select * from jsonb_array_elements(v_guardians) loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_gname := null;
        select full_name into v_gname from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_gname is not null and lower(trim(v_gname)) <> lower(trim(coalesce(v_g->>'full_name', ''))) then
          v_uyari := 'veli_adi_farkli';
          v_mevcut_ad := case when v_mevcut_ad is null then v_gname else v_mevcut_ad || ' / ' || v_gname end;
        end if;
      end loop;
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    else v_hatali := v_hatali + 1;
    end if;
    v_durumlar := v_durumlar || v_durum;
    v_class_ids := v_class_ids || v_class_id;   -- NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_keys := v_keys || (case when v_durum = 'hata' then null
      else lower(v_first) || '|' || lower(v_last) || '|' || v_birth::text end);
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object(
      'index', case when (v_row->>'index') ~ '^[0-9]+$' then (v_row->>'index')::int else v_idx end,
      'durum', v_durum, 'kod', v_kod, 'class_id', v_class_id,
      'uyari', v_uyari, 'mevcut_veli_adi', v_mevcut_ad));
  end loop;

  -- (e) payload içi mükerrer — parse edilmiş tarihle, tüm satırlar çözüldükten sonra (Dalga A düşük bulgu c)
  for v_idx in 1..v_n loop
    if v_keys[v_idx] is not null and (select count(*) from unnest(v_keys) as k where k = v_keys[v_idx]) > 1 then
      if v_durumlar[v_idx] = 'yeni' then v_yeni := v_yeni - 1; else v_atlanan := v_atlanan - 1; end if;
      v_hatali := v_hatali + 1;
      v_durumlar[v_idx] := 'hata';
      v_sonuc[v_idx] := v_sonuc[v_idx] || jsonb_build_object('durum', 'hata', 'kod', 'gecersiz_girdi');
    end if;
  end loop;

  -- ── Kota (FOUND ile fail-closed; iç RPC'nin kalıbı) ────────────────
  select pl.max_children into v_limit
  from subscriptions s join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active', 'trialing')
  limit 1;
  if not found then raise exception 'abonelik_yok'; end if;
  select count(*) into v_aktif from children
  where organization_id = v_org and deleted_at is null and status = 'active';
  v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('limit', v_limit, 'aktif', v_aktif, 'kalan', v_kalan),
      'cok_kampuslu', v_cok_kampuslu, 'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;
  if v_kalan is not null and v_yeni > v_kalan then raise exception 'cocuk_limiti'; end if;

  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    if v_durumlar[v_idx] <> 'yeni' then continue; end if;
    perform public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id', v_org,
      'child', jsonb_build_object(
        'first_name', trim(v_row->'child'->>'first_name'),
        'last_name', trim(v_row->'child'->>'last_name'),
        'birth_date', trim(v_row->'child'->>'birth_date'),
        'gender', nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''),
        'class_id', v_class_ids[v_idx],
        'status', 'active',
        'photo_consent', false),
      'guardians', (
        select jsonb_agg(jsonb_build_object(
          'full_name', trim(g->>'full_name'),
          'phone', trim(g->>'phone'),
          'email', nullif(trim(coalesce(g->>'email', '')), ''),
          'relation', g->>'relation',
          'is_primary', coalesce((g->>'is_primary')::boolean, false),
          'is_legal_representative', coalesce((g->>'is_legal_representative')::boolean, false),
          'can_pickup', true,
          'is_emergency_contact', false,
          'receives_notifications', true))
        from jsonb_array_elements(v_row->'guardians') as g)));
    v_eklenen := v_eklenen + 1;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6; 95_g40_grant_paritesi.sql ölçer).
revoke execute on function public.import_children(jsonb) from public;
revoke execute on function public.import_children(jsonb) from anon;
revoke execute on function public.import_children(jsonb) from authenticated;
grant  execute on function public.import_children(jsonb) to authenticated, service_role;
