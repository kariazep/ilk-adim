-- 20261117100000_y4_tasinanlar_kapilar.sql — Y4-1 (Taşınanlar): log_medication ve log_data_export kapılarının
-- yöneticiye açılması
--
-- Amaç: yerel Windows geçişinde beş rollü arayüz tek yöneticiye iner (Y4). Bu koşuda öğretmene ve veliye kilitli iki
-- yazma yolu yöneticiye açılır; öbür roller için hiçbir şey kapanmaz (söküm sonraki koşularda):
--   (1) log_medication — rol kapısı `v_role <> 'teacher'` yerine `health.manage` iznine bağlanır (owner / admin /
--       teacher). Öğretmenin "yalnız kendi sınıfı" daraltması yalnız teacher rolünde ve `not exists` biçiminde kalır
--       (save_health_profile'daki eş blokla aynı anlam; owner / admin için sınıf daraltması yoktur). Girdi kapısı,
--       org-korelasyon, rıza kapısı ve audit satırı AYNEN.
--   (2) log_data_export — en başa yönetici dalı eklenir: çağıran `org.privacy` sahibiyse VE p_child_id doluysa çocuk
--       bu okula ait ve silinmemiş olmalıdır (değilse `yetkisiz`); request_ip() + audit_log satırı
--       (action = 'data.exported', entity_type = 'child', entity_id = p_child_id,
--       diff = {"kapsam": "yonetici_cocuk_paketi"}) yazılır ve işlev döner. Veli zinciri AYNEN kalır; p_child_id boşken
--       yönetici de veli zincirine düşer ve `yetkisiz` alır.
-- Kaynak: docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md (Koşu Y4-1) ve koşu kartı
-- docs/superpowers/plans/y4-kartlar/y4-1-tasinanlar.md (P1; lider kararları F1, arayüz bölümü).
--
-- YÖNTEM: iki gövde koşu başındaki yerel katalogdan (pg_get_functiondef) alındı, yalnız kartın tarif ettiği bloklar
-- değişti. RPC imzaları, dönüş tipleri, hata kodları (yetkisiz / gecersiz_girdi / riza_yok), SECURITY DEFINER,
-- search_path, sahiplik ve ACL değişmez. Bu migration YENİ işlev yaratmaz: create or replace mevcut ACL'yi korur, bu
-- yüzden G40'ın "fonksiyon yaratan her migration revoke üçlüsünü yazar" maddesi uygulanmaz ve grant / revoke ifadesi
-- YAZILMAZ. Yeni tablo, politika, tetikleyici ya da indeks yoktur.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — iki işlevin bu migration'dan önceki katalog gövdesi (birebir; içindeki dosya:satır atıfları
-- o tarihte yazılmıştır). Yorum işaretleri kaldırılıp çalıştırılır; ACL create or replace ile korunur.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- CREATE OR REPLACE FUNCTION public.log_medication(p_org uuid, p_child uuid, p_medication text, p_note text DEFAULT NULL::text)
--  RETURNS uuid
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text := coalesce(public.current_role(p_org), '');
--   v_medication text := nullif(trim(p_medication), '');
--   v_note text := nullif(trim(p_note), '');
--   v_log_id uuid;
-- begin
--   -- KAPI 1: Rol — yalnız teacher yazabilir (TASARIM KARARI 3). owner/admin
--   -- DAHİL başka hiçbir rol bu kapıdan geçemez.
--   if v_role <> 'teacher' then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- KAPI 3: Girdi — @shared/medication ilacKaydiSchema sınırları SQL'de
--   -- (medication zorunlu ≤200, note opsiyonel ≤500). Bu kapı org-korelasyon/
--   -- rol-özel daraltma/rıza kapısından ÖNCE gelir (save_health_profile'daki
--   -- AYNI sıra) — geçersiz girdi, çocuğun var olup olmadığından veya rıza
--   -- durumundan BAĞIMSIZ olarak reddedilir.
--   if v_medication is null or length(v_medication) > 200 then
--     raise exception 'gecersiz_girdi';
--   end if;
--   if v_note is not null and length(v_note) > 500 then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
--   -- org-korelasyon deseni AYNEN — current_teacher_child_ids() org-agnostik
--   -- olduğundan TEK BAŞINA yetmez).
--   if not exists (
--     select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
--   ) then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir
--   -- (save_health_profile'daki AYNI ifade — "başka sınıf" öğretmeni burada
--   -- düşer, rıza durumundan BAĞIMSIZ).
--   if p_child not in (select public.current_teacher_child_ids()) then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- ══ RIZA KAPISI (health_data — TASARIM KARARI 1, save_health_profile'dan
--   -- BİREBİR kopya) ══════════════════════════════════════════════════════
--   if not exists (
--     select 1 from consents c
--     where c.organization_id = p_org
--       and c.subject_type = 'child'
--       and c.subject_id = p_child
--       and c.consent_type = 'health_data'
--       and c.granted
--       and c.revoked_at is null
--   ) then
--     raise exception 'riza_yok';
--   end if;
--
--   insert into medication_logs (organization_id, child_id, medication, note, given_by, given_at)
--   values (p_org, p_child, v_medication, v_note, auth.uid(), now())
--   returning id into v_log_id;
--
--   -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız child_id.
--   insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--   values (p_org, auth.uid(), 'medication.given', 'medication_log', v_log_id,
--           jsonb_build_object('child_id', p_child));
--
--   return v_log_id;
-- end;
-- $function$;
--
-- CREATE OR REPLACE FUNCTION public.log_data_export(p_organization_id uuid, p_child_id uuid)
--  RETURNS void
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_guardian_id uuid;
--   v_ip inet;
-- begin
--   -- Kimlik kapısı (veli zinciri) — 20260805110000_veli_portali_rpc.sql:145-147
--   -- AYNEN.
--   select id into v_guardian_id from guardians
--    where organization_id = p_organization_id and user_id = auth.uid() and deleted_at is null;
--   if not found then raise exception 'yetkisiz'; end if;
--
--   -- Velilik-bağı kapısı — YALNIZ p_child_id DOLUYSA çalışır (create_kvkk_
--   -- request'in AYNI iki kontrolü, 20260821110000_g26_haklar_talep.sql:97-107).
--   -- current_guardian_child_ids() org-agnostiktir — org-korelasyon kontrolü
--   -- BİLİNÇLİ KORUNUR (SİLİNMEZ).
--   if p_child_id is not null then
--     if not exists (
--       select 1 from children
--        where id = p_child_id and organization_id = p_organization_id and deleted_at is null
--     ) then
--       raise exception 'yetkisiz';
--     end if;
--
--     -- G57 Görev A1 — fail-closed biçim (teknik-mimari.md:322-326): `not in
--     -- (select …)` yerine `not exists`. Davranış AYNI: current_guardian_child_ids()
--     -- boş dönerse (çocuksuz veli) `not exists` true olur → raise exception.
--     if not exists (
--       select 1 from public.current_guardian_child_ids() as t(child_id)
--        where t.child_id = p_child_id
--     ) then
--       raise exception 'yetkisiz';
--     end if;
--   end if;
--
--   -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3), TÜM kapılar geçildikten SONRA.
--   v_ip := public.request_ip();
--
--   -- Audit insert — dallı. PII/serbest metin YASAK, diff YALNIZ `kapsam`
--   -- anahtarını taşır.
--   if p_child_id is not null then
--     insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
--     values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
--             jsonb_build_object('kapsam', 'veli_paketi'), v_ip);
--   else
--     insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
--     values (p_organization_id, auth.uid(), 'data.exported', 'guardian', v_guardian_id,
--             jsonb_build_object('kapsam', 'veli_kendi_verisi'), v_ip);
--   end if;
-- end;
-- $function$;
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 1. log_medication — rol kapısı `health.manage`; öğretmen daraltması yalnız teacher rolünde, `not exists` biçiminde.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
create or replace function public.log_medication(p_org uuid, p_child uuid, p_medication text, p_note text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_medication text := nullif(trim(p_medication), '');
  v_note text := nullif(trim(p_note), '');
  v_log_id uuid;
begin
  -- KAPI 1: Rol — `health.manage` izni (owner / admin org geneli; teacher
  -- yalnız kendi sınıfı, rol-özel daraltma aşağıda, org-korelasyondan SONRA).
  -- Y4-1: önceki "yalnız teacher" kapısı (TASARIM KARARI 3) yöneticiye açıldı;
  -- parent ve accounting HİÇ YAZAMAZ.
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: Girdi — @shared/medication ilacKaydiSchema sınırları SQL'de
  -- (medication zorunlu ≤200, note opsiyonel ≤500). Bu kapı org-korelasyon/
  -- rol-özel daraltma/rıza kapısından ÖNCE gelir (save_health_profile'daki
  -- AYNI sıra) — geçersiz girdi, çocuğun var olup olmadığından veya rıza
  -- durumundan BAĞIMSIZ olarak reddedilir.
  if v_medication is null or length(v_medication) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_teacher_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir
  -- (save_health_profile'daki eş blokla aynı anlam — "başka sınıf" öğretmeni
  -- burada düşer, rıza durumundan BAĞIMSIZ). owner / admin için daraltma yok.
  -- Fail-closed biçim: `not exists` (teknik-mimari "Fail-closed guard kuralı").
  if v_role = 'teacher' and not exists (
    select 1 from public.current_teacher_child_ids() as t(child_id)
     where t.child_id = p_child
  ) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — TASARIM KARARI 1, save_health_profile'dan
  -- BİREBİR kopya) ══════════════════════════════════════════════════════
  if not exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  ) then
    raise exception 'riza_yok';
  end if;

  insert into medication_logs (organization_id, child_id, medication, note, given_by, given_at)
  values (p_org, p_child, v_medication, v_note, auth.uid(), now())
  returning id into v_log_id;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız child_id.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'medication.given', 'medication_log', v_log_id,
          jsonb_build_object('child_id', p_child));

  return v_log_id;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 2. log_data_export — en başa yönetici dalı (`org.privacy` + p_child_id dolu); veli zinciri AYNEN.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
create or replace function public.log_data_export(p_organization_id uuid, p_child_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_guardian_id uuid;
  v_ip inet;
begin
  -- Y4-1 — yönetici dalı: çağıran `org.privacy` sahibiyse (owner / admin) VE
  -- p_child_id doluysa, çocuk bu okula ait ve silinmemiş olmalıdır; değilse
  -- yetkisiz. Geçerse IP + audit satırı yazılır ve işlev döner (veli zincirine
  -- girilmez). p_child_id boşken yönetici aşağıdaki veli zincirine düşer ve
  -- guardians satırı olmadığı için yetkisiz alır.
  if p_child_id is not null
     and public.role_can(coalesce(public.current_role(p_organization_id), ''), 'org.privacy') then
    if not exists (
      select 1 from children
       where id = p_child_id and organization_id = p_organization_id and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    v_ip := public.request_ip();

    -- PII/serbest metin YASAK, diff YALNIZ `kapsam` anahtarını taşır.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
            jsonb_build_object('kapsam', 'yonetici_cocuk_paketi'), v_ip);
    return;
  end if;

  -- Kimlik kapısı (veli zinciri) — 20260805110000_veli_portali_rpc.sql:145-147
  -- AYNEN.
  select id into v_guardian_id from guardians
   where organization_id = p_organization_id and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'yetkisiz'; end if;

  -- Velilik-bağı kapısı — YALNIZ p_child_id DOLUYSA çalışır (create_kvkk_
  -- request'in AYNI iki kontrolü, 20260821110000_g26_haklar_talep.sql:97-107).
  -- current_guardian_child_ids() org-agnostiktir — org-korelasyon kontrolü
  -- BİLİNÇLİ KORUNUR (SİLİNMEZ).
  if p_child_id is not null then
    if not exists (
      select 1 from children
       where id = p_child_id and organization_id = p_organization_id and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    -- G57 Görev A1 — fail-closed biçim (teknik-mimari "Fail-closed guard
    -- kuralı" paragrafı): `not in
    -- (select …)` yerine `not exists`. Davranış AYNI: current_guardian_child_ids()
    -- boş dönerse (çocuksuz veli) `not exists` true olur → raise exception.
    if not exists (
      select 1 from public.current_guardian_child_ids() as t(child_id)
       where t.child_id = p_child_id
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3), TÜM kapılar geçildikten SONRA.
  v_ip := public.request_ip();

  -- Audit insert — dallı. PII/serbest metin YASAK, diff YALNIZ `kapsam`
  -- anahtarını taşır.
  if p_child_id is not null then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
            jsonb_build_object('kapsam', 'veli_paketi'), v_ip);
  else
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
    values (p_organization_id, auth.uid(), 'data.exported', 'guardian', v_guardian_id,
            jsonb_build_object('kapsam', 'veli_kendi_verisi'), v_ip);
  end if;
end;
$function$;
