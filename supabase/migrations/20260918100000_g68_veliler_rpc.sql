-- G68-A/1 — Veliler ekranı (Faz 8 madde 8.4): üç DEFINER RPC —
-- `update_guardian` / `link_guardian_child` / `unlink_guardian_child`.
-- Spec: docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md §2
-- (sunucu sözleşmesi — kapı sırası, doğrulama eşikleri, hata kodları, audit
-- diff şekli BİREBİR bu belgeden). Plan: docs/superpowers/plans/
-- 2026-09-18-g68-veliler-ekrani.md "Dalga A".
--
-- Bu üç RPC bugüne kadar EKSİK olan "bağımsız veli düzenleme" ve "çocuk-veli
-- bağı yönetimi" yazma yollarını açar (spec §0 keşif: `upsert_child_with_
-- guardians` yalnız çocuk formu akışında veli/bağ yazar; `soft_delete_
-- guardian` (G57) yalnız BAĞSIZ veliyi siler; bu RPC'lerden ÖNCE bağlı bir
-- veliyi tek başına güncellemenin ya da tek bir bağı (ilişkiyi) koparmanın
-- yolu YOKTU).
--
-- ⚠ DEFERRED TRIGGER UYARISI (bağlayıcı, spec §2 + emsal 20260814120000_
-- g22_vasi_kurallar.sql:156-159): `check_guardian_invariants_trg`
-- `child_guardians` üzerinde `deferrable initially deferred` bir CONSTRAINT
-- trigger'dır (statement trigger DEĞİL, satır-bazlı) — bu RPC'lerin İÇİNDE
-- DEĞİL, transaction COMMIT anında (ya da `set constraints ... immediate`
-- ile açıkça istenirse daha erken) tetiklenir. Bu yüzden:
--   * `unlink_guardian_child` trigger'a GÜVENMEZ — kendi İÇİNDE açık bir
--     `son_temsilci` ön denetimi yapar (kalan `is_primary`/`is_legal_
--     representative` sayısını KENDİSİ sayar, trigger yalnız YEDEK/son
--     kapıdır — ör. bu RPC dışındaki bir yazma yolu değişmezi bozarsa).
--   * `link_guardian_child` trigger'ın ürettiği `gecersiz_durum` hatasını
--     (ör. bir çocuğun İLK velisi bayraksız — `is_primary=false` ve/veya
--     `is_legal_representative=false` — bağlanırsa) YAKALAMAZ/ÇEVİRMEZ;
--     `gecersiz_durum` (SQLSTATE P0001) AYNEN dışarı çıkar (spec §2, plan
--     RPC sözleşmesi).
--
-- Hata kodu kümesi TAM ve KAPALI (üç RPC'nin ürettiği): `yetkisiz` ·
-- `gecersiz_girdi` · `bulunamadi` · `telefon_kullanimda` · `zaten_bagli` ·
-- `son_temsilci` (+ link yolunda trigger kaynaklı `gecersiz_durum`, bu RPC
-- tarafından üretilmez/çevrilmez).
--
-- Grant modeli KAPALI (CLAUDE.md G40, teknik-mimari §4.6): her fonksiyon
-- `revoke execute … from public/anon/authenticated` üçlüsü + tek
-- `grant execute … to authenticated`; başka HİÇBİR role grant verilmez
-- (G57 emsalindeki iki role'e birden grant veren eski kalıp kopyalanmadı,
-- G40 sonrası kalıp G67'dir — 20260917150000_g67_yil_devri.sql).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.unlink_guardian_child(jsonb);
--   drop function if exists public.link_guardian_child(jsonb);
--   drop function if exists public.update_guardian(jsonb);

-- ════════════════════════════════════════════════════════════════════
-- 1. update_guardian(p jsonb) — DEFINER.
--    p = {organization_id, guardian_id, full_name, phone, email, address}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.update_guardian(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_gid uuid;
  v_full_name text;
  v_phone text;
  v_phone_norm text;
  v_email text;
  v_address text;
  v_old_full_name text;
  v_old_phone text;
  v_old_email text;
  v_old_address text;
  v_alanlar text[] := array[]::text[];
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_gid := nullif(p->>'guardian_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_gid is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  select full_name, phone, email, address
    into v_old_full_name, v_old_phone, v_old_email, v_old_address
  from guardians
  where id = v_gid and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- ── Doğrulama (spec §2 / plan RPC sözleşmesi BİREBİR) ────────────────
  v_full_name := trim(coalesce(p->>'full_name', ''));
  if char_length(v_full_name) < 2 or char_length(v_full_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_phone := trim(coalesce(p->>'phone', ''));
  if v_phone = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_phone_norm := regexp_replace(v_phone, '\D', '', 'g');
  if char_length(v_phone_norm) < 10 or char_length(v_phone_norm) > 15 then
    raise exception 'gecersiz_girdi';
  end if;

  v_email := nullif(trim(coalesce(p->>'email', '')), '');
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_address := nullif(trim(coalesce(p->>'address', '')), '');
  if v_address is not null and char_length(v_address) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Telefon tekilliği: aynı org'da BAŞKA (id <> v_gid) silinmemiş velide
  -- aynı normalize telefon varsa reddedilir. `id <> v_gid` sayesinde AYNI
  -- velinin kendi telefonu (biçimi değişse bile) bu kontrole ÇARPMAZ.
  if exists (
    select 1 from guardians g2
    where g2.organization_id = v_org
      and g2.id <> v_gid
      and g2.deleted_at is null
      and regexp_replace(g2.phone, '\D', '', 'g') = v_phone_norm
  ) then
    raise exception 'telefon_kullanimda';
  end if;

  -- Değişen alan adlarını topla (SIRA: full_name, phone, email, address —
  -- spec §2 A→B SÖZLEŞME 3). Değer/ad diff'e YAZILMAZ, yalnız alan adı.
  if v_old_full_name is distinct from v_full_name then
    v_alanlar := array_append(v_alanlar, 'full_name');
  end if;
  if v_old_phone is distinct from v_phone then
    v_alanlar := array_append(v_alanlar, 'phone');
  end if;
  if v_old_email is distinct from v_email then
    v_alanlar := array_append(v_alanlar, 'email');
  end if;
  if v_old_address is distinct from v_address then
    v_alanlar := array_append(v_alanlar, 'address');
  end if;

  update guardians set
    full_name = v_full_name,
    phone = v_phone,
    email = v_email,
    address = v_address,
    updated_at = now()
  where id = v_gid;

  if array_length(v_alanlar, 1) > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'guardian.updated', 'guardian', v_gid,
      jsonb_build_object('alanlar', to_jsonb(v_alanlar)));
  end if;

  return jsonb_build_object('guardian_id', v_gid);
end;
$$;

revoke execute on function public.update_guardian(jsonb) from public;
revoke execute on function public.update_guardian(jsonb) from anon;
revoke execute on function public.update_guardian(jsonb) from authenticated;
grant  execute on function public.update_guardian(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. link_guardian_child(p jsonb) — DEFINER.
--    p = {organization_id, guardian_id, child_id, relation, is_primary?,
--         can_pickup?, is_emergency_contact?, is_legal_representative?,
--         receives_notifications?}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.link_guardian_child(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_gid uuid;
  v_cid uuid;
  v_relation text;
  v_is_primary boolean;
  v_can_pickup boolean;
  v_is_emergency boolean;
  v_is_legal boolean;
  v_receives_notifications boolean;
  v_cgid uuid;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_gid := nullif(p->>'guardian_id', '')::uuid;
    v_cid := nullif(p->>'child_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_gid is null or v_cid is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from guardians where id = v_gid and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'bulunamadi';
  end if;
  if not exists (
    select 1 from children where id = v_cid and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'bulunamadi';
  end if;

  v_relation := trim(coalesce(p->>'relation', ''));
  if char_length(v_relation) < 1 or char_length(v_relation) > 40 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Bayraklar: anahtar yoksa varsayılan; anahtar VARSA jsonb tipi boolean
  -- DEĞİLSE fail-closed reddedilir (G67 şekil denetimi kalıbı — spec §2).
  if p ? 'is_primary' then
    if jsonb_typeof(p->'is_primary') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_is_primary := (p->>'is_primary')::boolean;
  else
    v_is_primary := false;
  end if;

  if p ? 'can_pickup' then
    if jsonb_typeof(p->'can_pickup') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_can_pickup := (p->>'can_pickup')::boolean;
  else
    v_can_pickup := true;
  end if;

  if p ? 'is_emergency_contact' then
    if jsonb_typeof(p->'is_emergency_contact') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_is_emergency := (p->>'is_emergency_contact')::boolean;
  else
    v_is_emergency := false;
  end if;

  if p ? 'is_legal_representative' then
    if jsonb_typeof(p->'is_legal_representative') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_is_legal := (p->>'is_legal_representative')::boolean;
  else
    v_is_legal := false;
  end if;

  if p ? 'receives_notifications' then
    if jsonb_typeof(p->'receives_notifications') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_receives_notifications := (p->>'receives_notifications')::boolean;
  else
    v_receives_notifications := true;
  end if;

  if exists (
    select 1 from child_guardians where child_id = v_cid and guardian_id = v_gid
  ) then
    raise exception 'zaten_bagli';
  end if;

  -- `check_guardian_invariants_trg` deferred (dosya başı yorumu) — bu INSERT
  -- trigger'ı tetikler ama denetim COMMIT anında yapılır; ihlal (ör. çocuğun
  -- İLK velisi bayraksız bağlanıyorsa) `gecersiz_durum` olarak AYNEN dışarı
  -- çıkar, burada YAKALANMAZ/ÇEVRİLMEZ.
  insert into child_guardians (
    organization_id, child_id, guardian_id, relation, is_primary, can_pickup,
    is_emergency_contact, is_legal_representative, receives_notifications
  ) values (
    v_org, v_cid, v_gid, v_relation, v_is_primary, v_can_pickup,
    v_is_emergency, v_is_legal, v_receives_notifications
  )
  returning id into v_cgid;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'guardian.linked', 'guardian', v_gid,
    jsonb_build_object('child_id', v_cid, 'relation', v_relation));

  return jsonb_build_object('child_guardian_id', v_cgid);
end;
$$;

revoke execute on function public.link_guardian_child(jsonb) from public;
revoke execute on function public.link_guardian_child(jsonb) from anon;
revoke execute on function public.link_guardian_child(jsonb) from authenticated;
grant  execute on function public.link_guardian_child(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. unlink_guardian_child(p jsonb) — DEFINER.
--    p = {organization_id, guardian_id, child_id}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.unlink_guardian_child(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_gid uuid;
  v_cid uuid;
  v_cg_id uuid;
  v_relation text;
  v_is_primary boolean;
  v_is_legal boolean;
  v_kalan_primary int;
  v_kalan_legal int;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_gid := nullif(p->>'guardian_id', '')::uuid;
    v_cid := nullif(p->>'child_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_gid is null or v_cid is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  select id, relation, is_primary, is_legal_representative
    into v_cg_id, v_relation, v_is_primary, v_is_legal
  from child_guardians
  where child_id = v_cid and guardian_id = v_gid and organization_id = v_org;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- Deferred trigger yalnız YEDEK kapıdır (dosya başı yorumu) — bu RPC
  -- KENDİ İÇİNDE açık bir "son temsilci" ön denetimi yapar. AYNI kilit
  -- uzayı (`hashtextextended(child_id::text, 0)`) `check_guardian_
  -- invariants` ile aynıdır (20260814120000_g22_vasi_kurallar.sql:127) —
  -- write-skew'i aynı şekilde kapatır.
  perform pg_advisory_xact_lock(hashtextextended(v_cid::text, 0));

  select count(*) filter (where is_primary),
         count(*) filter (where is_legal_representative)
    into v_kalan_primary, v_kalan_legal
  from child_guardians
  where child_id = v_cid and guardian_id <> v_gid;

  if (v_is_primary and v_kalan_primary = 0) or (v_is_legal and v_kalan_legal = 0) then
    raise exception 'son_temsilci';
  end if;

  delete from child_guardians where id = v_cg_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'guardian.unlinked', 'guardian', v_gid,
    jsonb_build_object('child_id', v_cid, 'relation', v_relation));

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.unlink_guardian_child(jsonb) from public;
revoke execute on function public.unlink_guardian_child(jsonb) from anon;
revoke execute on function public.unlink_guardian_child(jsonb) from authenticated;
grant  execute on function public.unlink_guardian_child(jsonb) to authenticated;
