-- Dalga 3 (sağlık & kayıt) Görev 2 — sağlık profili YAZMA yolu: save_health_
-- profile / get_child_health_summary RPC'leri + health_data rıza kapısı.
-- Kaynak: .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/gorev-2-brief.md
-- (Görev 2 Adım 1-4). Şema/RLS: 20260805160000_saglik_sema.sql (Görev 1) —
-- child_health_profiles'a yalnız `grant select` verildi, INSERT/UPDATE grant'ı
-- HİÇ yok; bu yüzden yazma yolu SECURITY DEFINER RPC'lerden geçmek ZORUNDA
-- (mesajlasma_rpc.sql'deki AYNI kalıp — GRANT seviyesinde kilit).
--
-- TASARIM KARARI 1 (rıza kapısı ifadesi — brief'in kalıbından SAPMA, rapora
-- taşınacak): brief'in "Interfaces" bloğu geçerli-rıza ifadesini `c.id=(select
-- id from consents ... order by created_at desc limit 1)` alt-sorgusuyla
-- tarif ediyor. `consents` tablosunda (20260804110000_consents.sql) `created_
-- at` kolonu YOK (yalnız `granted_at`) — bu yüzden alt-sorgu birebir kopyalanamaz.
-- Daha önemlisi: AYNI migration'daki `consents_tek_acik_uq` KISMİ UNIQUE INDEX
-- (organization_id,subject_type,subject_id,consent_type) WHERE granted AND
-- revoked_at is null) zaten "bu dörtlü için AÇIK satır EN FAZLA BİR tane
-- olabilir" değişmezini DB seviyesinde garanti ediyor — dolayısıyla "en güncel
-- açık satır" ile "tek açık satır" AYNI şey, ekstra sıralama alt-sorgusu
-- GEREKSİZ karmaşıklık. Canlı PRECEDENT: supabase/functions/manage-media/
-- index.ts (`assertConsentOrDeclaration`, photo_consent için AYNI tek-tabloluk
-- varsayımıyla) bu ifadeyi tam olarak `granted=true AND revoked_at is null`
-- biçiminde, alt-sorgusuz uyguluyor — o kod D1 dersini (revoked_at'ten türetme)
-- ZATEN kanıtlamış durumda. Bu migration AYNI precedent'i izler: hem
-- save_health_profile hem get_child_health_summary AŞAĞIDAKİ tek ifadeyi
-- kullanır (G5 log_medication da BUNU kopyalamalı — brief'teki "created_at"
-- değil, buradaki ifadeyi):
--   exists (select 1 from consents c where c.organization_id=<org> and
--     c.subject_type='child' and c.subject_id=<child> and
--     c.consent_type='health_data' and c.granted and c.revoked_at is null)
--
-- TASARIM KARARI 2 (FULL-REPLACE semantiği): p_profile jsonb'deki sekiz alanın
-- TÜMÜ opsiyonel (@shared/health saglikProfiliSchema ile birebir) — ANCAK bu
-- "kısmi patch" anlamına GELMEZ: G3-G4'teki tek ekranlık sağlık formu HER
-- kaydetmede profilin TAMAMINI gönderir (upsert_child_with_guardians'ın kendi
-- alanları için zaten uyguladığı "tam değiştirme" ilkesiyle AYNI). Bu yüzden
-- jsonb'de bulunmayan bir anahtar ile açıkça `null` gönderilen bir anahtar
-- AYNI şekilde işlenir (kolon NULL'a çekilir) — kısmi güncelleme YOKTUR. G3-G4
-- formu bu varsayımla (her zaman TAM profili gönder) kodlanmalı.
--
-- TASARIM KARARI 3 (audit diff'te PHI sızıntısı önlemi): child.created gibi
-- emsallerde diff jsonb'si gerçek alan değerlerini taşır (ör. first_name).
-- Sağlık verisi (alerji/hastalık/ilaç notu) daha hassas bir PHI kategorisi
-- olduğundan, health_profile.updated audit satırı gerçek sağlık İÇERİĞİNİ
-- DEĞİL yalnız HANGİ alanların gönderildiğini (anahtar listesi) + child_id'yi
-- taşır — "ne değişti" izlenebilir kalır, "içerik ne" audit_log'a SIZMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 1. save_health_profile(p_org, p_child, p_profile) — ÜÇ KAPI (rol + abonelik
--    + girdi) + health_data RIZA KAPISI (dördüncü, domain'e özgü kapı).
--    Kapı SIRASI send_message (20260805104000_mesajlasma_rpc.sql) İLE AYNI:
--    rol(geniş) → abonelik → girdi → org-korelasyon guard'ı → rol-özel
--    daraltma (teacher) → riza kapısı → upsert+audit.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_health_profile(p_org uuid, p_child uuid, p_profile jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');

  v_allergies_raw jsonb;
  v_illnesses_raw jsonb;

  v_blood_type text;
  v_allergies text[];
  v_allergy_notes text;
  v_illnesses text[];
  v_diet_notes text;
  v_medication_notes text;
  v_emergency_notes text;
  v_special_condition text;

  v_profile_id uuid;
  v_touched_keys jsonb;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin (org geneli) veya teacher (rol-özel
  -- daraltma aşağıda, org-korelasyondan SONRA) yazabilir; parent HİÇ YAZAMAZ.
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message'daki abonelik_yok bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — p_profile bir jsonb NESNESİ olmalı; bilinmeyen anahtar
  -- reddedilir (yalnız @shared/health saglikProfiliSchema'daki 8 anahtar).
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_object_keys(p_profile) as k
    where k not in (
      'blood_type', 'allergies', 'allergy_notes', 'illnesses',
      'diet_notes', 'medication_notes', 'emergency_notes', 'special_condition'
    )
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Metin alanları: tip (string|null) + trim + ≤2000 (saglikMetniSchema ile
  -- AYNI sınır). Anahtar hiç yoksa (FULL-REPLACE kararı — yukarıda) NULL.
  if p_profile ? 'blood_type' and jsonb_typeof(p_profile->'blood_type') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'allergy_notes' and jsonb_typeof(p_profile->'allergy_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'diet_notes' and jsonb_typeof(p_profile->'diet_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'medication_notes' and jsonb_typeof(p_profile->'medication_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'emergency_notes' and jsonb_typeof(p_profile->'emergency_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'special_condition' and jsonb_typeof(p_profile->'special_condition') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;

  v_blood_type := nullif(trim(p_profile->>'blood_type'), '');
  v_allergy_notes := nullif(trim(p_profile->>'allergy_notes'), '');
  v_diet_notes := nullif(trim(p_profile->>'diet_notes'), '');
  v_medication_notes := nullif(trim(p_profile->>'medication_notes'), '');
  v_emergency_notes := nullif(trim(p_profile->>'emergency_notes'), '');
  v_special_condition := nullif(trim(p_profile->>'special_condition'), '');

  if length(coalesce(v_blood_type, '')) > 2000
     or length(coalesce(v_allergy_notes, '')) > 2000
     or length(coalesce(v_diet_notes, '')) > 2000
     or length(coalesce(v_medication_notes, '')) > 2000
     or length(coalesce(v_emergency_notes, '')) > 2000
     or length(coalesce(v_special_condition, '')) > 2000
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Slug diziler: allergies/illnesses — child_health_profiles'ın CHECK
  -- kısıtlarındaki (20260805160000_saglik_sema.sql) sabit dizilerle BİREBİR
  -- (@shared/health HEALTH_ALLERGY_SLUGS/HEALTH_ILLNESS_SLUGS'ın SQL yansıması).
  v_allergies_raw := p_profile->'allergies';
  if v_allergies_raw is null or jsonb_typeof(v_allergies_raw) = 'null' then
    v_allergies := null;
  elsif jsonb_typeof(v_allergies_raw) = 'array' then
    select array_agg(value) into v_allergies from jsonb_array_elements_text(v_allergies_raw) as value;
    if v_allergies is not null and not (
      v_allergies <@ array['fistik','gluten','sut','yumurta','kakao','cilek','bal','deniz_urunleri']::text[]
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    raise exception 'gecersiz_girdi';
  end if;

  v_illnesses_raw := p_profile->'illnesses';
  if v_illnesses_raw is null or jsonb_typeof(v_illnesses_raw) = 'null' then
    v_illnesses := null;
  elsif jsonb_typeof(v_illnesses_raw) = 'array' then
    select array_agg(value) into v_illnesses from jsonb_array_elements_text(v_illnesses_raw) as value;
    if v_illnesses is not null and not (
      v_illnesses <@ array['astim','diyabet','epilepsi','kalp','g6pd','gelisim']::text[]
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message'daki org-korelasyon
  -- deseni AYNEN — current_teacher_child_ids() org-agnostik olduğundan TEK
  -- BAŞINA yetmez; cross-org deneme burada 'yetkisiz' ile düşer).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir.
  if v_role = 'teacher' and p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — spec karar 4, fail-closed) ══════════════
  -- TASARIM KARARI 1 (yukarıdaki başlık yorumu): consents_tek_acik_uq
  -- değişmezine dayanan alt-sorgusuz ifade, manage-media precedent'iyle AYNI.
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

  -- Kaç alan gönderildiğini (İÇERİK değil, yalnız anahtar adları) audit'e
  -- taşımak için — TASARIM KARARI 3.
  select coalesce(jsonb_agg(k), '[]'::jsonb) into v_touched_keys
  from jsonb_object_keys(p_profile) as k;

  insert into child_health_profiles (
    organization_id, child_id, blood_type, allergies, allergy_notes, illnesses,
    diet_notes, medication_notes, emergency_notes, special_condition, updated_by
  ) values (
    p_org, p_child, v_blood_type, v_allergies, v_allergy_notes, v_illnesses,
    v_diet_notes, v_medication_notes, v_emergency_notes, v_special_condition, auth.uid()
  )
  on conflict (child_id) do update set
    blood_type = excluded.blood_type,
    allergies = excluded.allergies,
    allergy_notes = excluded.allergy_notes,
    illnesses = excluded.illnesses,
    diet_notes = excluded.diet_notes,
    medication_notes = excluded.medication_notes,
    emergency_notes = excluded.emergency_notes,
    special_condition = excluded.special_condition,
    updated_by = excluded.updated_by
    -- updated_at: set_updated_at trigger'ı (BEFORE UPDATE, Görev 1'de zaten
    -- tabloya bağlandı) otomatik now() yazar — burada elle SET edilmez.
  returning id into v_profile_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'health_profile.updated', 'child_health_profile', v_profile_id,
          jsonb_build_object('child_id', p_child, 'fields_updated', v_touched_keys));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_child_health_summary(p_org, p_child) returns jsonb — SECURITY
--    DEFINER, rol-dallı maskeleme. Abonelik kapısı YOK (okuma — unread_
--    summary İLE AYNI emsal, kota tüketmeyen bir görüntüleme).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_child_health_summary(p_org uuid, p_child uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_is_staff boolean := false;
  v_is_guardian boolean := false;
  v_riza_var boolean;
  v_special_condition text;
begin
  if v_role in ('owner', 'admin') then
    v_is_staff := true;
  elsif v_role = 'teacher' and p_child in (select public.current_teacher_child_ids()) then
    v_is_staff := true;
  elsif p_child in (select public.current_guardian_child_ids()) then
    v_is_guardian := true;
  end if;

  if not v_is_staff and not v_is_guardian then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı: staff dalı org'a zaten current_role ile bağlı
  -- ama guardian dalı current_guardian_child_ids() org-agnostik (send_
  -- message'daki AYNI gerekçe) — HER İKİ dal için de çocuğun GERÇEKTEN p_org'a
  -- ait olduğu burada doğrulanır (org-B'nin başka org'un çocuğunu p_org'unu
  -- kendi org'u vererek sorgulaması bu adımda 'yetkisiz' ile düşer).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rıza durumu — save_health_profile'daki AYNI ifade (TASARIM KARARI 1).
  v_riza_var := exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  );

  if v_is_staff then
    -- owner/admin/teacher-of-child: TAM veri (riza_var yalnız BİLGİ amaçlı).
    select chp.special_condition into v_special_condition
    from child_health_profiles chp
    where chp.child_id = p_child and chp.organization_id = p_org;
    return jsonb_build_object('special_condition', v_special_condition, 'riza_var', v_riza_var);
  end if;

  -- guardian-of-child: rıza YOKSA maskele (null) — UI maske metnini kendisi
  -- basar (spec kararı, brief Adım 2 son cümlesi).
  if v_riza_var then
    select chp.special_condition into v_special_condition
    from child_health_profiles chp
    where chp.child_id = p_child and chp.organization_id = p_org;
    return jsonb_build_object('special_condition', v_special_condition, 'riza_var', true);
  end if;

  return jsonb_build_object('special_condition', null, 'riza_var', false);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_health_profile(uuid, uuid, jsonb) from public;
grant execute on function public.save_health_profile(uuid, uuid, jsonb) to authenticated, service_role;

revoke execute on function public.get_child_health_summary(uuid, uuid) from public;
grant execute on function public.get_child_health_summary(uuid, uuid) to authenticated, service_role;
