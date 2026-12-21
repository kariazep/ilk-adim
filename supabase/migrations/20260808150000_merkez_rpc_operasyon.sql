-- G03 Faz 1 Görev 6 — RPC merkezileştirme C: sağlık/operasyon/finans
-- fonksiyonlarının kalan TÜM literal rol-listesi ('owner','admin' vb.)
-- kapıları public.role_can() çağrısına taşınır. Fonksiyon gövdeleri
-- kaynaktan AYNEN kopyalandı — YALNIZ kapı satırı (R2 kalıbı) değişti.
-- İmzalar DEĞİŞMEDİ; `create or replace` mevcut grant'ları SIFIRLAMAZ, bu
-- yüzden grant/revoke blokları burada TEKRARLANMADI (Görev 4/5 emsaliyle
-- AYNI gerekçe). Bu, Faz 1'in SON SQL görevidir — aşağıdaki SÜPÜRME/SAPMA
-- NOTU Faz 1'in tam-merkezileştirme kanıtının bir parçasıdır (task-6-report.md
-- SÜPÜRME SINIFLANDIRMA TABLOSU'nda ayrıntılı).
--
-- SAPMA NOTU 1 (canlı tanım doğrulaması — brief kontrolör eki madde 2 AYNEN,
-- Görev 4'te 2 / Görev 5'te 2 override emsali): brief'in Step 1 tablosundaki
-- AŞAĞIDAKİ satırlar CANLI DEĞİL — bu migration'da DÖNÜŞTÜRÜLMEDİ (`grep -rn
-- "function public.<ad>" supabase/migrations/` ile doğrulandı, ayrıntı
-- task-6-report.md):
--   a) get_org_health_consent_status (20260805180000_saglik_liste_rpc.sql:38,
--      :58) — 20260807160000_saglik_roster_rpc.sql:91 bu fonksiyonu DROP
--      ediyor ("prod'a hiç çıkmamış temiz yüzey", o dosyanın kendi başlık
--      yorumu). Şema artık bu fonksiyonu İÇERMİYOR — burada `create or
--      replace` ile yeniden yaratmak DAVRANIŞ DEĞİŞİKLİĞİ (kaldırılmış bir
--      RPC yüzeyinin sessizce geri getirilmesi) olurdu, Faz 1'in
--      "davranış-koruyucu" ilkesini ihlal eder. DOKUNULMADI.
--   b) upsert_child_with_guardians (20260805160000_saglik_sema.sql:191 —
--      brief'in KENDİ Step 1 satırı; ve 20260804150000_borc_turu.sql:94) —
--      bu fonksiyonun SON/canlı tanımı ikisi de DEĞİL: 20260808130000_
--      merkez_rpc_uyelik.sql:316 (Görev 4) `create or replace` ile YENİDEN
--      tanımlamış VE kapısını ZATEN `public.role_can(coalesce(public.
--      current_role(v_org), ''), 'child.create')`'e taşımış (:355 kapı —
--      İNCELEME DÜZELTMESİ: bu satır önceki turda sehven 'org.admin' diye
--      anılmıştı, gerçek anahtar child.create; o dosyanın kendi GERİ ALMA
--      listesi: "upsert_child_with_guardians ← 20260805160000_
--      saglik_sema.sql:152-356 (SON tanım; :191 kapı)" — saglik_sema.sql'i
--      KAYNAK olarak zaten kullanmış). Burada TEKRAR `create or replace`
--      YAPILMADI (Görev 4'ün işini AYNI anahtarla bile tekrarlamak gereksiz
--      çift-tanım; farklı bir anahtarla yapmak Görev 4'ü SESSİZCE geçersiz
--      kılardı).
--   c) enroll_application (20260804150000_borc_turu.sql:303) ve approve_lottery
--      (20260804150000_borc_turu.sql:461) — SON/canlı tanımları 20260808140000_
--      merkez_rpc_kura.sql'de (Görev 5), kapıları ZATEN `public.role_can(...,
--      'lottery.manage')`'e taşınmış (bkz. o dosyanın GERİ ALMA listesi).
--      borc_turu.sql satırları brief'in "fees.manage" etiketiyle işaretlemişti
--      — bu etiket bu üç fonksiyonun (a/b/c) DOMAİNİYLE (çocuk/kura) UYUMSUZ;
--      muhtemel bir kopyala-yapıştır kalıntısı (kontrolör ekinin save_fee_plan
--      satırından). Her halükârda üçü de CANLI DEĞİL (a/b: Görev 4, c: Görev
--      5 tarafından zaten merkezileştirilmiş) — DOKUNULMADI.
--
-- SAPMA NOTU 2 (SON/canlı dosya seçimi — R2'nin normal işleyişi, SAPMA
-- DEĞİL): save_service_route için brief'in KENDİSİ iki kaynak işaret ediyor
-- (20260806160000_servis_sema.sql:174 + 20260807150000_servis_simetrik_
-- okuma.sql:59) — SON/canlı tanım servis_simetrik_okuma.sql'de (`grep`
-- doğrulandı, servis_sema.sql'den SONRAKİ tek override), bu yüzden gövde
-- ORADAN kopyalandı. get_finance_summary için brief AYRI bir satır veriyor
-- (20260807110000_oran_format.sql:44) — bu da SON/canlı tanım (20260806180000_
-- gider_sema.sql:366'daki İLK tanımı override eder); gider_sema.sql'den
-- YALNIZ save_expense/delete_expense alındı, o dosyadaki get_finance_summary
-- kopyası (satır 345-458) CANLI OLMADIĞI için atlandı.
--
-- İNCELEME DÜZELTMESİ TURU 1 (kod incelemesi bulgusu — Important): TAM
-- SÜPÜRME'nin kendi bulgusu (f) — `20260731100000_daily_reports.sql:242-276`
-- içindeki 4 `report-photos` storage.objects policy'si (select/insert/
-- update/delete) CANLI ve literal kapılıydı, hiçbir görev tarafından
-- kapsanmamıştı. Bu turda R1 (policy kalıbı, coalesce biçimi) ile
-- dönüştürüldü — aşağıda ayrı bir "storage — report-photos" bölümünde.
-- ANAHTAR: `org.admin` (literal küme `('owner','admin')` — kardeş bucket
-- `child-photos`'un Görev 3'teki dönüşümüyle AYNI küme ({owner,admin}),
-- FARKLI anahtar: child-photos `child.create` kullanır, report-photos
-- `org.admin` kullanır; `health.manage` KULLANILMADI çünkü onun rol kümesi
-- {owner,admin,teacher} literal kümeden {owner,admin} FARKLI olurdu —
-- eşleme-güvenliği kuralı ihlali). Bucket/path koşulları (`bucket_id =
-- 'report-photos'`,
-- `(storage.foldername(name))[2]::uuid in (select public.
-- current_teacher_child_ids())` OR dalı) AYNEN korundu — yalnız rol-listesi
-- parçası değişti (teacher erişimi HÂLÂ ayrı OR dalından gelir, role_can'a
-- TAŞINMADI, davranış BİREBİR aynı kaldı). Süpürme tablosundaki (f) satırı
-- artık (a)'ya taşınır — task-6-report.md'ye ek olarak işlendi.
--
-- GERİ ALMA: her fonksiyon için önceki tanım aşağıdaki kaynak dosya/satırdaki
-- gövdedir — oradan `create or replace function` ile AYNEN geri yüklenir:
--   save_health_profile        ← 20260805170000_saglik_rpc.sql:55-237 (:81 kapı)
--   get_child_health_summary   ← 20260805170000_saglik_rpc.sql:245-312 (:259 kapı, dallanma)
--   get_org_health_roster      ← 20260807160000_saglik_roster_rpc.sql:28-84 (:57 kapı, :81 dallanma)
--   get_development_stats      ← 20260805200000_gelisim_sema.sql:277-413 (:302 kapı)
--   add_child_contact          ← 20260806120000_kisiler_sema.sql:119-194 (:140 kapı)
--   resolve_child_contact      ← 20260806120000_kisiler_sema.sql:287-353 (:306 kapı)
--   update_child_contact       ← 20260806120000_kisiler_sema.sql:362-437 (:382 kapı)
--   delete_child_contact       ← 20260806120000_kisiler_sema.sql:446-490 (:459 kapı)
--   resolve_absence_notice     ← 20260806110000_mazeret_sema.sql:243-373 (:267 kapı)
--   create_staff_leave         ← 20260806150000_izin_sema.sql:118-196 (:139 kapı)
--   resolve_staff_leave        ← 20260806150000_izin_sema.sql:205-273 (:224 kapı)
--   log_communication          ← 20260806190000_iletisim_logu_sema.sql:111-179 (:133 kapı)
--   save_staff_member          ← 20260806140000_personel_rpc.sql:64-206 (:92 kapı)
--   archive_staff_member       ← 20260806140000_personel_rpc.sql:214-259 (:227 kapı)
--   import_teachers_to_staff   ← 20260806140000_personel_rpc.sql:269-335 (:283 kapı)
--   save_service_route         ← 20260807150000_servis_simetrik_okuma.sql:34-163 (SON tanım; :59 kapı)
--   delete_service_route       ← 20260806160000_servis_sema.sql:286-333 (:299 kapı)
--   assign_child_route         ← 20260806160000_servis_sema.sql:341-402 (:355 kapı)
--   get_org_route_child_counts ← 20260807100000_rota_sayim_rpc.sql:26-53 (:41 kapı)
--   get_finance_summary        ← 20260807110000_oran_format.sql:23-138 (SON tanım; :44 kapı)
--   save_expense                ← 20260806180000_gider_sema.sql:180-281 (:202 kapı)
--   delete_expense               ← 20260806180000_gider_sema.sql:288-337 (:301 kapı)
--   set_child_document          ← 20260805210000_evrak_sema.sql:97-167 (:113 kapı)
--   save_attendance              ← 20260807120000_yoklama_rapor_rol_kapisi.sql:33-156 (:79 kapı)
--   save_daily_reports           ← 20260807120000_yoklama_rapor_rol_kapisi.sql:170-385 (:228 kapı)
--   save_fee_plan                ← 20260803105000_effective_features.sql:79-203 (:115 kapı)
-- Örnek (save_staff_member):
--   if v_role not in ('owner', 'admin') then
--     raise exception 'yetkisiz';
--   end if;
--
-- GERİ ALMA (İNCELEME DÜZELTMESİ TURU 1 — storage policy'leri): her
-- DROP/CREATE çifti için orijinal tanımı kaynağından geri yükle — kaynak:
-- 20260731100000_daily_reports.sql:242-276 (4 policy: report_photos_select
-- :242-249, report_photos_insert :251-258, report_photos_update :260-267,
-- report_photos_delete :269-276). Örnek (report_photos_select):
--   drop policy "report_photos_select" on storage.objects;
--   create policy "report_photos_select" on storage.objects
--     for select using (
--       bucket_id = 'report-photos'
--       and (
--         coalesce(public.current_role((storage.foldername(name))[1]::uuid), '') in ('owner','admin')
--         or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
--       )
--     );

-- ════════════════════════════════════════════════════════════════════
-- 20260805170000_saglik_rpc.sql — save_health_profile / get_child_health_summary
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
  if not public.role_can(v_role, 'health.manage') then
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
  if public.role_can(v_role, 'org.admin') then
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
-- 20260807160000_saglik_roster_rpc.sql — get_org_health_roster (get_org_
-- health_consent_status BU DOSYADA drop edilmiş, canlı değil — SAPMA NOTU 1a)
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_org_health_roster(p_org uuid)
returns table (
  child_id uuid,
  first_name text,
  last_name text,
  class_id uuid,
  class_name text,
  class_color text,
  class_shift text,
  blood_type text,
  allergies text[],
  allergy_notes text,
  illnesses text[],
  diet_notes text,
  medication_notes text,
  emergency_notes text,
  special_condition text,
  riza_var boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: get_org_health_consent_status İLE AYNI üçlü (owner/admin/teacher —
  -- teacher aşağıda kendi sınıfına daraltılır).
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  return query
  select c.id, c.first_name, c.last_name, c.class_id,
         cl.name, cl.color, cl.shift,
         p.blood_type, p.allergies, p.allergy_notes, p.illnesses, p.diet_notes,
         p.medication_notes, p.emergency_notes, p.special_condition,
         exists (
           select 1 from consents co
           where co.organization_id = p_org
             and co.subject_type = 'child'
             and co.subject_id = c.id
             and co.consent_type = 'health_data'
             and co.granted
             and co.revoked_at is null
         )
  from children c
  left join classes cl on cl.id = c.class_id and cl.deleted_at is null
  left join child_health_profiles p on p.child_id = c.id
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and (public.role_can(v_role, 'org.admin') or c.id in (select public.current_teacher_child_ids()))
  order by c.first_name, c.last_name;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260805200000_gelisim_sema.sql — get_development_stats
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_development_stats(p_org uuid, p_child uuid, p_start date, p_end date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_days_with_attendance int;
  v_present_days int;
  v_absent_days int;
  v_excused_days int;
  v_attendance_rate int;
  v_days_with_reports int;
  v_mood_counts jsonb;
  v_sleep_counts jsonb;
  v_food_counts jsonb;
  v_activity_highlights jsonb := '[]'::jsonb;
  v_teacher_notes jsonb := '[]'::jsonb;
  v_seen_activities text[] := '{}';
  v_text text;
  r record;
begin
  -- Rol kapısı: yalnız owner/admin/teacher — parent HİÇ ERİŞEMEZ.
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı.
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu.
  if v_role = 'teacher' and p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  if p_start is null or p_end is null or p_end < p_start then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── attendance (TASARIM KARARI 4: taslak/yayın ayrımı YOK, tüm kayıtlar
  --    sayılır) ─────────────────────────────────────────────────────────
  select
    count(*),
    count(*) filter (where status = 'present'),
    count(*) filter (where status = 'absent'),
    count(*) filter (where status = 'excused')
    into v_days_with_attendance, v_present_days, v_absent_days, v_excused_days
  from attendance
  where organization_id = p_org and child_id = p_child and date between p_start and p_end;

  v_attendance_rate := case
    when v_days_with_attendance > 0 then round((v_present_days * 100.0) / v_days_with_attendance)
    else 0
  end;

  -- ── daily_reports (TASARIM KARARI 4: YALNIZ published_at is not null) ──
  select count(*) into v_days_with_reports
  from daily_reports
  where organization_id = p_org and child_id = p_child and date between p_start and p_end
    and published_at is not null;

  select coalesce(jsonb_object_agg(mood, cnt), '{}'::jsonb) into v_mood_counts
  from (
    select mood, count(*) as cnt
    from daily_reports
    where organization_id = p_org and child_id = p_child and date between p_start and p_end
      and published_at is not null and mood is not null
    group by mood
  ) m;

  -- sleep_counts (TASARIM KARARI 3: nap_start dolu/boş ikili kova).
  select coalesce(jsonb_object_agg(bucket, cnt), '{}'::jsonb) into v_sleep_counts
  from (
    select (case when nap_start is not null then 'uyudu' else 'uyumadi' end) as bucket, count(*) as cnt
    from daily_reports
    where organization_id = p_org and child_id = p_child and date between p_start and p_end
      and published_at is not null
    group by 1
  ) s;

  -- food_counts (TASARIM KARARI 3: üç öğün alanı birleştirilir).
  select coalesce(jsonb_object_agg(val, cnt), '{}'::jsonb) into v_food_counts
  from (
    select kv.value as val, count(*) as cnt
    from daily_reports dr
    cross join lateral jsonb_each_text(dr.meals) as kv(key, value)
    where dr.organization_id = p_org and dr.child_id = p_child and dr.date between p_start and p_end
      and dr.published_at is not null
    group by kv.value
  ) f;

  -- activity_highlights (≤5, en yeni günden geriye, BENZERSİZ, ≤200 kırpma) +
  -- teacher_notes (≤3, en yeni günden geriye, dedupe YOK, ≤200 kırpma) —
  -- computeDevelopmentStats'ın reportDaysDesc döngüsü AYNEN.
  for r in
    select activities, teacher_note
    from daily_reports
    where organization_id = p_org and child_id = p_child and date between p_start and p_end
      and published_at is not null
    order by date desc
  loop
    v_text := nullif(trim(coalesce(r.activities, '')), '');
    if v_text is not null
       and not (v_text = any(v_seen_activities))
       and jsonb_array_length(v_activity_highlights) < 5
    then
      v_seen_activities := array_append(v_seen_activities, v_text);
      v_activity_highlights := v_activity_highlights || to_jsonb(left(v_text, 200));
    end if;

    v_text := nullif(trim(coalesce(r.teacher_note, '')), '');
    if v_text is not null and jsonb_array_length(v_teacher_notes) < 3 then
      v_teacher_notes := v_teacher_notes || to_jsonb(left(v_text, 200));
    end if;
  end loop;

  return jsonb_build_object(
    'days_with_attendance', v_days_with_attendance,
    'present_days', v_present_days,
    'absent_days', v_absent_days,
    'excused_days', v_excused_days,
    'attendance_rate', v_attendance_rate,
    'days_with_reports', v_days_with_reports,
    'mood_counts', v_mood_counts,
    'sleep_counts', v_sleep_counts,
    'food_counts', v_food_counts,
    'activity_highlights', v_activity_highlights,
    'teacher_notes', v_teacher_notes
  );
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806120000_kisiler_sema.sql — add_child_contact / resolve_child_contact
-- / update_child_contact / delete_child_contact (request_child_contact'ın
-- parent-only kapısı [`v_role <> 'parent'`] brief'in tablosunda YOK —
-- Sahiplik/daraltma koşulu DEĞİL ama izin-anahtarı da DEĞİL, dokunulmadı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.add_child_contact(
  p_org uuid,
  p_child uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_contact_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin doğrudan onaylı kişi ekleyebilir.
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — kisiOnerSchema sınırlarının SQL seviyesi aynası
  -- (tablo CHECK'leriyle BİREBİR — savunma derinliği, erken 'gecersiz_girdi').
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into child_contacts (
    organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by
  ) values (
    p_org, p_child, v_name, v_relationship, v_phone, p_can_pickup, 'approved', null
  )
  returning id into v_contact_id;

  -- Audit (TASARIM KARARI 3): request_child_contact İLE AYNI anahtar
  -- ('contact.requested') — diff'teki status='approved' iki yolu ayırt eder.
  -- Kişi ADI/TELEFONU audit'e YAZILMAZ; entity_id = p_child (child_document.
  -- updated kalıbı AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.requested', 'child_contact', p_child,
          jsonb_build_object('contact_id', v_contact_id, 'relationship', v_relationship,
                              'can_pickup', p_can_pickup, 'status', 'approved'));

  return v_contact_id;
end;
$$;

create or replace function public.resolve_child_contact(
  p_org uuid,
  p_contact uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_new_status text;
begin
  -- KAPI 1: Rol — yalnız owner/admin (teacher DAHİL başka rol resolve
  -- edemez — brief AYNEN "resolve_child_contact owner/admin").
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 2 — resolve dahil tüm yazmalarda ÜÇ KAPI).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request/
  -- resolve_absence_notice emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir.
  if v_contact.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- REDDE not ZORUNLU (resolve_absence_notice İLE AYNI ilke — onayda not
  -- opsiyonel, redde not zorunlu).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;

  update child_contacts
     set status = v_new_status,
         resolution_note = nullif(v_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_contact and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.resolved', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'status', v_new_status,
                              'resolution_note', nullif(v_note, '')));
end;
$$;

create or replace function public.update_child_contact(
  p_org uuid,
  p_contact uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
begin
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_child_contact İLE AYNI okuma-değiştirme
  -- güvence deseni).
  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- YALNIZ approved üstünde (brief AYNEN) — pending/rejected kayıt
  -- düzenlenemez (önce resolve edilmeli).
  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  update child_contacts
     set name = v_name,
         relationship = v_relationship,
         phone = v_phone,
         can_pickup = p_can_pickup
   where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): teslim yetkisi (can_pickup) sessizce değişemez —
  -- diff YALNIZ contact_id + can_pickup (YENİ değer) taşır; ad/telefon/
  -- yakınlık İÇERİK olarak audit'e YAZILMAZ (health_profile.updated İLE AYNI
  -- veri-minimizasyonu ilkesi); entity_id = v_contact.child_id (contact.
  -- requested/resolved İLE AYNI kalıp).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.updated', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', p_can_pickup));
end;
$$;

create or replace function public.delete_child_contact(
  p_org uuid,
  p_contact uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
begin
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  delete from child_contacts where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): onaylı kayıt hard-delete edilse bile iz kalır — diff
  -- YALNIZ contact_id + can_pickup (silinmeden ÖNCEKİ değer) taşır; ad/
  -- telefon/yakınlık YİNE HARİÇ (veri-minimizasyonu ilkesi AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.deleted', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', v_contact.can_pickup));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806110000_mazeret_sema.sql — resolve_absence_notice (create_absence_
-- notice brief tablosunda YOK — parent-only kapısı Sahiplik/daraltma
-- kategorisine benzer bir rol-DEĞER kapısı DEĞİL, dokunulmadı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_absence_notice(
  p_org uuid,
  p_notice uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_notice absence_notices%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_class_id uuid;
  v_day date;
  v_affected int;
  v_present_dates date[] := '{}';
  v_resolution_note text;
  v_new_status text;
begin
  -- KAPI 1: Rol — owner/admin (org geneli) veya teacher (rol-özel daraltma
  -- aşağıda, FOR UPDATE'ten SONRA — publish_development_report kalıbı AYNEN).
  if not public.role_can(v_role, 'absence.resolve') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 3 — resolve_kvkk_request emsalinden
  -- BİLİNÇLİ sapma, gerekçe dosya başı notunda).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request/
  -- publish_development_report emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_notice from absence_notices
   where id = p_notice and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğunun talebini
  -- işleyebilir.
  if v_role = 'teacher' and v_notice.child_id not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir (resolve_kvkk_request/
  -- publish_development_report İLE AYNI ilke — brief AYNEN "pending değilse
  -- gecersiz_durum").
  if v_notice.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- REDDE not ZORUNLU (resolve_kvkk_request'in HER İKİ dalda zorunlu tuttuğu
  -- notundan FARKLI — brief burada yalnız redde zorunlu kılıyor, onayda
  -- opsiyonel: aşağıdaki present-gün çakışması otomatik eklenir).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if p_approve then
    select class_id into v_class_id from children
     where id = v_notice.child_id and organization_id = p_org and deleted_at is null;

    -- FİX TURU 1 (inceleme — Important): şubesi olmayan çocuk (sınıf soft-
    -- delete edilmiş — dosya başı FİX TURU 1 notu) attendance.class_id NOT
    -- NULL kısıtına ÇARPMADAN, kapalı hata sözlüğündeki 'sube_atanmadi' ile
    -- fail-closed reddedilir (send_message'ın AYNI anahtarı — semantik
    -- birebir). Bu kontrol OLMADAN owner/admin (teacher-daraltmasından muaf)
    -- ham bir 23502 ile karşılaşırdı.
    if v_class_id is null then
      raise exception 'sube_atanmadi';
    end if;

    -- TASARIM KARARI 4: hafta sonu/tatil filtresi YOK — aralıktaki HER gün.
    v_day := v_notice.date_from;
    while v_day <= v_notice.date_to loop
      insert into attendance (organization_id, child_id, class_id, date, status, note, recorded_by)
      values (p_org, v_notice.child_id, v_class_id, v_day, 'excused',
              'Mazeret onayı: ' || v_notice.id::text, auth.uid())
      on conflict (child_id, date) do update set
        status = 'excused',
        note = 'Mazeret onayı: ' || v_notice.id::text,
        recorded_by = auth.uid()
      where attendance.status is distinct from 'present';

      -- WHERE bloklanan (mevcut satır 'present') satırlarda ROW_COUNT=0 —
      -- ON CONFLICT DO UPDATE ... WHERE false ile aynı sonuç (Postgres
      -- belgeleri: koşul sağlanmayan satır "güncellenmemiş" sayılır).
      get diagnostics v_affected = row_count;
      if v_affected = 0 then
        v_present_dates := array_append(v_present_dates, v_day);
      end if;

      v_day := v_day + 1;
    end loop;

    v_resolution_note := v_note;
    if array_length(v_present_dates, 1) > 0 then
      v_resolution_note := trim(
        v_resolution_note ||
        case when v_resolution_note <> '' then ' ' else '' end ||
        '(Zaten mevcut, değişmedi: ' || array_to_string(v_present_dates, ', ') || ')'
      );
    end if;
    v_new_status := 'approved';
  else
    v_resolution_note := v_note;
    v_new_status := 'rejected';
  end if;

  update absence_notices
     set status = v_new_status,
         resolution_note = nullif(v_resolution_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_notice and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.resolved', 'absence_notice', p_notice,
          jsonb_build_object('status', v_new_status, 'resolution_note', nullif(v_resolution_note, ''),
                              'child_id', v_notice.child_id));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806150000_izin_sema.sql — create_staff_leave / resolve_staff_leave
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_staff_leave(
  p_org uuid,
  p_staff uuid,
  p_type text,
  p_from date,
  p_to date,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_note text := trim(coalesce(p_note, ''));
  v_staff staff_members%rowtype;
  v_leave_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — owner/admin/teacher DIŞINDAKİ hiçbir rol (parent DAHİL)
  -- bu kapıdan geçemez.
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — izinTalepSchema (@shared/leave) sınırlarının SQL
  -- seviyesi aynası (tablo CHECK'leriyle BİREBİR — savunma derinliği).
  if p_type is null or p_type not in ('yillik', 'hastalik', 'mazeret', 'ucretsiz') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: staff aktif + org'a ait (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — pasif/arşivlenmiş personel için de yeni bir
  -- izin talebi açılamaz).
  select * into v_staff from staff_members
   where id = p_staff and organization_id = p_org and active = true;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma (TASARIM KARARI 3): teacher yalnız KENDİ köprülü
  -- kaydı için talep açabilir — köprü yoksa (hesapsız personel) veya başka
  -- bir personel için denerse yetkisiz. owner/admin bu daraltmadan MUAF.
  if v_role = 'teacher' and (v_staff.user_id is null or v_staff.user_id <> auth.uid()) then
    raise exception 'yetkisiz';
  end if;

  insert into staff_leaves (
    organization_id, staff_id, type, start_date, end_date, note, status, requested_by
  ) values (
    p_org, p_staff, p_type, p_from, p_to, nullif(v_note, ''), 'pending', auth.uid()
  )
  returning id into v_leave_id;

  -- Audit (TASARIM KARARI 5): NOT (serbest metin, BEYAN) SIZMAZ — yalnız
  -- staff_id+type+tarihler.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff_leave.created', 'staff_leave', v_leave_id,
          jsonb_build_object('staff_id', p_staff, 'type', p_type,
                              'start_date', p_from, 'end_date', p_to));

  return v_leave_id;
end;
$$;

create or replace function public.resolve_staff_leave(
  p_org uuid,
  p_leave uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_leave staff_leaves%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_new_status text;
begin
  -- KAPI 1: Rol — yalnız owner/admin (teacher DAHİL başka rol resolve
  -- edemez — kendi talebi olsa bile, resolve_child_contact kalıbı AYNEN).
  if not public.role_can(v_role, 'leave.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 4 — resolve dahil tüm yazmalarda ÜÇ KAPI).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_child_contact/
  -- resolve_absence_notice emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_leave from staff_leaves
   where id = p_leave and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir.
  if v_leave.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- REDDE not ZORUNLU (resolve_child_contact/resolve_absence_notice İLE AYNI
  -- ilke — onayda not opsiyonel, redde not zorunlu).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;

  -- Çekirdek alanlar (staff_id/type/start_date/end_date) DEĞİŞMEZ — yalnız
  -- durum-makinesi alanları güncellenir.
  update staff_leaves
     set status = v_new_status,
         resolution_note = nullif(v_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_leave and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff_leave.resolved', 'staff_leave', p_leave,
          jsonb_build_object('status', v_new_status, 'resolution_note', nullif(v_note, ''),
                              'staff_id', v_leave.staff_id));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806190000_iletisim_logu_sema.sql — log_communication
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_communication(
  p_org uuid,
  p_type text,
  p_action text,
  p_title text,
  p_target text,
  p_count int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_title text := trim(coalesce(p_title, ''));
  v_target text := trim(coalesce(p_target, ''));
  v_log_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — tebligat/hatırlatma/resmi-yazı ÜRETEBİLEN roller
  -- (brief AYNEN "rol owner/admin/teacher"); parent DAHİL diğer hiçbir rol
  -- log YAZAMAZ.
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_expense/send_message'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — log_type/action sabit listeler (tablo CHECK'i YEDEK
  -- savunma hattı, save_expense kategori kalıbı AYNEN), title/target
  -- uzunluk-boşluk, count negatif OLAMAZ.
  if p_type is null or p_type not in ('tebligat', 'hatirlatma', 'resmi_yazi') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_action is null or p_action not in ('uretildi', 'kopyalandi', 'yazdirildi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = '' or length(v_target) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_count is null or p_count < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
  values (p_org, p_type, p_action, v_title, v_target, p_count, auth.uid())
  returning id into v_log_id;

  -- Audit: diff yalnız log_type+action (TASARIM KARARI 5'in devamı — title/
  -- target_summary/recipient_count audit_log'a YAZILMAZ, health_profile.
  -- updated/contact.requested İLE AYNI veri-minimizasyonu ilkesi; brief AYNEN
  -- "diff: log_type+action — minimal").
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'communication.logged', 'communication_log', v_log_id,
          jsonb_build_object('log_type', p_type, 'action', p_action));

  return v_log_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806140000_personel_rpc.sql — save_staff_member / archive_staff_member
-- / import_teachers_to_staff
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_staff_member(
  p_org uuid,
  p_staff uuid,
  p_profile jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_profile->>'name', ''));
  v_role_slug text := p_profile->>'role';
  v_phone text := trim(coalesce(p_profile->>'phone', ''));
  v_email text := trim(coalesce(p_profile->>'email', ''));
  v_default_shift text := p_profile->>'defaultShift';
  v_weekly_shifts jsonb := coalesce(p_profile->'weeklyShifts', '{}'::jsonb);
  v_user_id_text text := nullif(trim(coalesce(p_profile->>'userId', '')), '');
  v_user_id uuid;
  v_active_raw jsonb := p_profile->'active';
  v_active boolean;
  v_key text;
  v_val text;
  v_existing staff_members%rowtype;
  v_staff_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin personel kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — personelSchema sınırlarının SQL seviyesi aynası (TEK
  -- savunma hattı, TASARIM KARARI 1).
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_role_slug is null or v_role_slug not in ('ogretmen', 'yardimci', 'asci', 'temizlik', 'servis', 'idari') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_default_shift is null or v_default_shift not in ('sabah', 'ogle', 'tam-gun', 'kapali') then
    raise exception 'gecersiz_girdi';
  end if;
  -- active: jsonb_typeof ile GERÇEK boolean'a zorlanır (ham 22P02 sızdırmadan
  -- önce tip kontrolü — "yes"/"1" gibi zorlama-kabul eden metinler REDDEDİLİR).
  if v_active_raw is null or jsonb_typeof(v_active_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_active := (p_profile->>'active')::boolean;
  -- weekly_shifts: yalnız "1".."5" anahtarları + shift-enum değerleri (bilinmeyen
  -- anahtar/değer gecersiz_girdi — brief AYNEN).
  if jsonb_typeof(v_weekly_shifts) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_weekly_shifts) loop
    if v_key not in ('1', '2', '3', '4', '5') then
      raise exception 'gecersiz_girdi';
    end if;
    if v_val not in ('sabah', 'ogle', 'tam-gun', 'kapali') then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- Girdi kapısından SONRA: user_id korelasyon guard'ı (TASARIM KARARI 2) —
  -- ham uuid cast hatası sızdırmadan ÖNCE biçim regex'i.
  if v_user_id_text is not null then
    if v_user_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_user_id := v_user_id_text::uuid;
    -- FİX TURU 1 (G4 incelemesi bulgusu — Important): rol kısıtı EKLENDİ —
    -- yalnız status='active' kontrolü bir owner/admin'in bir PARENT'ın
    -- user_id'sini staff kaydına köprülemesine izin veriyordu; bugün sızıntı
    -- YOK (mevcut kapılar current_role'ü AYRICA doğruluyor) ama gelecekteki
    -- rol-duyarlı bir yüzey yalnız staff_members.user_id=auth.uid() köprüsüne
    -- güvenirse risk gerçekleşir — parent'a köprü artık kapalı.
    if not exists (
      select 1 from organization_members
      where organization_id = p_org and user_id = v_user_id and status = 'active'
        and role in ('teacher', 'admin', 'owner')
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_user_id := null;
  end if;

  if p_staff is null then
    insert into staff_members (
      organization_id, name, role, phone, email, default_shift, weekly_shifts, user_id, active
    ) values (
      p_org, v_name, v_role_slug, nullif(v_phone, ''), nullif(v_email, ''), v_default_shift,
      v_weekly_shifts, v_user_id, v_active
    )
    returning id into v_staff_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi (brief AYNEN) —
    -- FOR UPDATE ile satır kilidi (child_contacts/absence_notices emsali AYNEN).
    select * into v_existing from staff_members
     where id = p_staff and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update staff_members
       set name = v_name,
           role = v_role_slug,
           phone = nullif(v_phone, ''),
           email = nullif(v_email, ''),
           default_shift = v_default_shift,
           weekly_shifts = v_weekly_shifts,
           user_id = v_user_id,
           active = v_active
     where id = p_staff and organization_id = p_org;

    v_staff_id := p_staff;
  end if;

  -- Audit (TASARIM KARARI 3): AD/TELEFON/E-POSTA YAZILMAZ — yalnız staff_id/
  -- role/active.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
          jsonb_build_object('staff_id', v_staff_id, 'role', v_role_slug, 'active', v_active));

  return v_staff_id;
end;
$$;

create or replace function public.archive_staff_member(
  p_org uuid,
  p_staff uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_staff staff_members%rowtype;
begin
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_child_contact/resolve_absence_notice
  -- emsali AYNEN — kilit olmadan iki eşzamanlı arşivleme çağrısı ikisi de
  -- active=true görüp durum kontrolünü geçebilir).
  select * into v_staff from staff_members
   where id = p_staff and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: zaten pasifse gecersiz_durum (çift-arşivleme reddedilir).
  if v_staff.active = false then
    raise exception 'gecersiz_durum';
  end if;

  update staff_members set active = false where id = p_staff and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff.deleted', 'staff_member', p_staff,
          jsonb_build_object('staff_id', p_staff));
end;
$$;

create or replace function public.import_teachers_to_staff(p_org uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_member record;
  v_shift_source text;
  v_default_shift text;
  v_staff_id uuid;
  v_count int := 0;
begin
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  for v_member in
    select om.user_id, p.full_name
      from organization_members om
      join profiles p on p.id = om.user_id
     where om.organization_id = p_org and om.role = 'teacher' and om.status = 'active'
  loop
    -- İDEMPOTENT: user_id-köprülü kayıt ZATEN varsa atla (brief AYNEN).
    if exists (
      select 1 from staff_members where organization_id = p_org and user_id = v_member.user_id
    ) then
      continue;
    end if;

    -- TASARIM KARARI 5: class_teachers → classes.shift, is_lead ÖNCE, soft-
    -- delete edilmiş sınıflar hariç, eşitlikte fiziksel/insert sırası (ctid).
    select c.shift into v_shift_source
      from class_teachers ct
      join classes c on c.id = ct.class_id
     where ct.organization_id = p_org and ct.user_id = v_member.user_id and c.deleted_at is null
     order by ct.is_lead desc, ct.ctid
     limit 1;

    v_default_shift := case
      when v_shift_source in ('sabah', 'ogle') then v_shift_source
      else 'tam-gun'
    end;

    insert into staff_members (organization_id, name, role, default_shift, user_id, active)
    values (p_org, v_member.full_name, 'ogretmen', v_default_shift, v_member.user_id, true)
    returning id into v_staff_id;

    v_count := v_count + 1;

    -- Audit (TASARIM KARARI 3): save_staff_member İLE AYNI anahtar/diff biçimi.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
            jsonb_build_object('staff_id', v_staff_id, 'role', 'ogretmen', 'active', true));
  end loop;

  return v_count;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260807150000_servis_simetrik_okuma.sql — save_service_route (SON/canlı
-- tanım — 20260806160000_servis_sema.sql'deki İLK tanımı override eder,
-- SAPMA NOTU 2).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_service_route(
  p_org uuid,
  p_route uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_data->>'name', ''));
  v_plate text := trim(coalesce(p_data->>'plate', ''));
  v_phone text := trim(coalesce(p_data->>'phone', ''));
  v_driver_id_text text := nullif(trim(coalesce(p_data->>'driverStaffId', '')), '');
  v_driver_id uuid;
  v_capacity_raw jsonb := p_data->'capacity';
  v_capacity integer;
  v_active_raw jsonb := p_data->'active';
  v_active boolean;
  v_existing service_routes%rowtype;
  v_route_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin güzergah kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_staff_member'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — guzergahSchema sınırlarının SQL seviyesi aynası (TEK
  -- savunma hattı, personelSchema/save_staff_member kalıbı AYNEN).
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_plate <> '' and length(v_plate) > 20 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- capacity: jsonb_typeof ile GERÇEK number'a zorlanır (ham 22P02
  -- sızdırmadan önce tip kontrolü — save_staff_member'ın active alanı İLE AYNI
  -- kalıp); gönderilmemişse (null) opsiyonel alan atlanır.
  if v_capacity_raw is not null and jsonb_typeof(v_capacity_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_capacity_raw is not null then
    if (v_capacity_raw)::text !~ '^-?\d+$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_capacity := (v_capacity_raw)::text::integer;
    if v_capacity <= 0 then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_capacity := null;
  end if;
  -- active: jsonb_typeof ile GERÇEK boolean'a zorlanır (save_staff_member İLE
  -- AYNI kalıp).
  if v_active_raw is null or jsonb_typeof(v_active_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_active := (v_active_raw)::text::boolean;

  -- Şoför-rol guard'ı (TASARIM KARARI, brief AYNEN): driver_staff_id doluysa
  -- AYNI org + role='servis' + aktif olmalı — değilse gecersiz_girdi (ham
  -- FK-cast hatası sızdırmadan ÖNCE biçim regex'i, save_staff_member'ın
  -- user_id korelasyon guard'ı kalıbı AYNEN).
  if v_driver_id_text is not null then
    if v_driver_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_driver_id := v_driver_id_text::uuid;
    if not exists (
      select 1 from staff_members
      where id = v_driver_id and organization_id = p_org and role = 'servis' and active = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_driver_id := null;
  end if;

  if p_route is null then
    insert into service_routes (
      organization_id, name, plate, driver_staff_id, phone, capacity, active
    ) values (
      p_org, v_name, nullif(v_plate, ''), v_driver_id, nullif(v_phone, ''), v_capacity, v_active
    )
    returning id into v_route_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi — FOR UPDATE ile
    -- satır kilidi (save_staff_member emsali AYNEN).
    select * into v_existing from service_routes
     where id = p_route and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update service_routes
       set name = v_name,
           plate = nullif(v_plate, ''),
           driver_staff_id = v_driver_id,
           phone = nullif(v_phone, ''),
           capacity = v_capacity,
           active = v_active
     where id = p_route and organization_id = p_org;

    v_route_id := p_route;
  end if;

  -- Audit (TASARIM KARARI 4): ad/plaka/telefon YAZILMAZ — yalnız route_id/
  -- active/driver_staff_id (yapısal alanlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.saved', 'service_route', v_route_id,
          jsonb_build_object('route_id', v_route_id, 'active', v_active, 'driver_staff_id', v_driver_id));

  return v_route_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806160000_servis_sema.sql — delete_service_route / assign_child_route
-- (save_service_route BU DOSYADA DEĞİL — SON/canlı tanım yukarıda,
-- servis_simetrik_okuma.sql'den).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.delete_service_route(
  p_org uuid,
  p_route uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi (save_service_route/resolve_* emsali AYNEN).
  select * into v_route from service_routes
   where id = p_route and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- BELGELİ İYİLEŞTİRME (İlkadım deleteRoute'u öğrencilerin serviceRouteId'
  -- sini TEMİZLEMEZDİ — ServiceSection.tsx başlık yorumu "bu bileşenin işi"
  -- diyordu, yani UI'ın sorumluluğuna bırakılmıştı, çağıran unutursa yetim
  -- kayıt riski vardı). Burada AYNI transaction'da atomik yapılır — çocuk
  -- bağı FK'nin `on delete set null`ı beklemeden, silme İLE BİRLİKTE temizlenir.
  update children set service_route_id = null
   where service_route_id = p_route and organization_id = p_org;

  delete from service_routes where id = p_route and organization_id = p_org;

  -- Audit (TASARIM KARARI 4): diff yalnız route_id (staff.deleted kalıbı AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.deleted', 'service_route', p_route,
          jsonb_build_object('route_id', p_route));
end;
$$;

create or replace function public.assign_child_route(
  p_org uuid,
  p_child uuid,
  p_route uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (create_absence_notice/add_child_
  -- contact'taki org-korelasyon deseni AYNEN — TASARIM KARARI 5).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  if p_route is not null then
    -- Rota org'a ait değilse/bulunamazsa gecersiz_girdi (TASARIM KARARI 5).
    select * into v_route from service_routes
     where id = p_route and organization_id = p_org;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- PASİF rotaya atama gecersiz_durum (brief AYNEN) — kapasite kontrolü
    -- BİLEREK YOK (İlkadım birebir davranış, G7 UI'da amber uyarı verir).
    if v_route.active = false then
      raise exception 'gecersiz_durum';
    end if;

    update children set service_route_id = p_route
     where id = p_child and organization_id = p_org;
  else
    -- null = çıkar.
    update children set service_route_id = null
     where id = p_child and organization_id = p_org;
  end if;

  -- Audit (brief AYNEN): diff YALNIZ child_id+route_id — ad/plaka GİRMEZ.
  -- p_route null olduğunda diff.route_id de null (çıkar olayının kaydı).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.child_assigned', 'child', p_child,
          jsonb_build_object('child_id', p_child, 'route_id', p_route));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260807100000_rota_sayim_rpc.sql — get_org_route_child_counts
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_org_route_child_counts(p_org uuid)
returns table (route_id uuid, cocuk_sayisi integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: owner/admin/teacher — veli tarafının kendi dar RPC'si var
  -- (get_child_route_info). Abonelik kapısı YOK (salt-okunur agrega,
  -- get_org_health_consent_status emsali). PII DÖNMEZ — yalnız sayım:
  -- teacher'ın children_select RLS'i kendi sınıfına daraltır, bu RPC
  -- DEFINER olarak org-tüm SAYIMI döner (D4-G7 asimetri kapanışı).
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;
  return query
  select c.service_route_id, count(*)::integer
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and c.service_route_id is not null
  group by c.service_route_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260807110000_oran_format.sql — get_finance_summary (SON/canlı tanım —
-- 20260806180000_gider_sema.sql:345-458'deki İLK tanımı override eder,
-- SAPMA NOTU 2).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_finance_summary(
  p_org uuid,
  p_start date,
  p_end date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_toplam_gelir numeric(12,2);
  v_toplam_gider numeric(12,2);
  v_due_toplam numeric(12,2);
  v_collected_toplam numeric(12,2);
  v_tahsilat_orani numeric(5,2);
  v_aylik jsonb;
  v_kategori jsonb;
begin
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  if p_start is null or p_end is null or p_start > p_end then
    raise exception 'gecersiz_girdi';
  end if;

  -- Gelir (TASARIM KARARI 8): payments.paid_at aralıkta; invoices JOIN'i
  -- org-guard + deleted_at filtresi için (payments'ta deleted_at YOK).
  select coalesce(sum(p.amount), 0)::numeric(12,2) into v_toplam_gelir
  from payments p
  join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
  where p.organization_id = p_org
    and p.paid_at between p_start and p_end;

  -- Gider: expenses.expense_date aralıkta, silik hariç.
  select coalesce(sum(e.amount), 0)::numeric(12,2) into v_toplam_gider
  from expenses e
  where e.organization_id = p_org
    and e.deleted_at is null
    and e.expense_date between p_start and p_end;

  -- Aylık seri: p_start-p_end arasındaki HER ay (veri yoksa 0/0) —
  -- generate_series ay-kesin sınırları kapsar (TASARIM KARARI 8).
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'ay', to_char(mo.ay, 'YYYY-MM'),
        'gelir', coalesce(g.gelir, 0)::numeric(12,2),
        'gider', coalesce(gd.gider, 0)::numeric(12,2)
      )
      order by mo.ay
    ),
    '[]'::jsonb
  ) into v_aylik
  from generate_series(date_trunc('month', p_start::timestamp), date_trunc('month', p_end::timestamp), interval '1 month') as mo(ay)
  left join (
    select date_trunc('month', p.paid_at::timestamp) as ay, sum(p.amount)::numeric(12,2) as gelir
    from payments p
    join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
    where p.organization_id = p_org and p.paid_at between p_start and p_end
    group by date_trunc('month', p.paid_at::timestamp)
  ) g on g.ay = mo.ay
  left join (
    select date_trunc('month', e.expense_date::timestamp) as ay, sum(e.amount)::numeric(12,2) as gider
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
    group by date_trunc('month', e.expense_date::timestamp)
  ) gd on gd.ay = mo.ay;

  -- Kategori dağılımı: yalnız o aralıkta gideri OLAN kategoriler (TASARIM
  -- KARARI 8) — tutara göre azalan sıra (kaynağın BarChart'ı da sıralı
  -- görünmesi için değil, deterministik bir sunum sırası için).
  select coalesce(
    jsonb_agg(jsonb_build_object('category', category, 'toplam', toplam) order by toplam desc),
    '[]'::jsonb
  ) into v_kategori
  from (
    select e.category as category, sum(e.amount)::numeric(12,2) as toplam
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
    group by e.category
  ) k;

  -- Tahsilat oranı (TASARIM KARARI 8 — KAYNAKTAN SAPMA belgeli): aralıktaki
  -- (due_date ile), cancelled HARİÇ invoices'ta paid+partial olanların amount
  -- toplamı / TÜMÜNÜN amount toplamı.
  select coalesce(sum(i.amount) filter (where i.status in ('paid', 'partial')), 0)::numeric(12,2),
         coalesce(sum(i.amount), 0)::numeric(12,2)
    into v_collected_toplam, v_due_toplam
  from invoices i
  where i.organization_id = p_org
    and i.deleted_at is null
    and i.status <> 'cancelled'
    and i.due_date between p_start and p_end;

  if v_due_toplam > 0 then
    -- v1.1 G2 — ORAN KURALI (teknik-mimari §19): RPC oran alanları 0-100
    -- YÜZDE PUANIDIR (attendance_rate emsali). 0-1 kesir dönemi kapandı.
    v_tahsilat_orani := round(v_collected_toplam * 100.0 / v_due_toplam, 2);
  else
    v_tahsilat_orani := 0;
  end if;

  return jsonb_build_object(
    'aylik', v_aylik,
    'kategori_dagilimi', v_kategori,
    'toplam_gelir', v_toplam_gelir,
    'toplam_gider', v_toplam_gider,
    'net', v_toplam_gelir - v_toplam_gider,
    'tahsilat_orani', v_tahsilat_orani
  );
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260806180000_gider_sema.sql — save_expense / delete_expense
-- (get_finance_summary BU DOSYADA DEĞİL — SON/canlı tanım yukarıda,
-- oran_format.sql'den).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_expense(
  p_org uuid,
  p_expense uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_data->>'description', ''));
  v_category text := p_data->>'category';
  v_amount_raw jsonb := p_data->'amount';
  v_amount numeric(12,2);
  v_expense_date_text text := p_data->>'expenseDate';
  v_expense_date date;
  v_existing expenses%rowtype;
  v_expense_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin gider kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_service_route'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_description = '' or length(v_description) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kategori (TASARIM KARARI 5): sabit liste, @shared/finance
  -- EXPENSE_CATEGORY_SLUGS İLE BİREBİR.
  if v_category is null or v_category not in (
    'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira', 'personel-maas',
    'temizlik-hijyen', 'bakim-onarim', 'diger'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- amount: ZORUNLU alan — fail-closed simetrik kalıp (TASARIM KARARI 6).
  if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  v_amount := (p_data->>'amount')::numeric(12,2);
  if v_amount <= 0 or v_amount > 999999.99 then
    raise exception 'gecersiz_girdi';
  end if;

  -- expenseDate: ham 22007/22008 hatası sızdırmadan ÖNCE exception bloğu
  -- (record_payment'ın paid_at ayrıştırma kalıbı AYNEN).
  if v_expense_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_expense_date := v_expense_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if p_expense is null then
    insert into expenses (organization_id, description, amount, category, expense_date)
    values (p_org, v_description, v_amount, v_category, v_expense_date)
    returning id into v_expense_id;
  else
    -- Update modunda satır org'a ait değilse/silikse gecersiz_girdi — FOR
    -- UPDATE ile satır kilidi (save_service_route emsali AYNEN).
    select * into v_existing from expenses
     where id = p_expense and organization_id = p_org and deleted_at is null
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update expenses
       set description = v_description,
           amount = v_amount,
           category = v_category,
           expense_date = v_expense_date
     where id = p_expense and organization_id = p_org;

    v_expense_id := p_expense;
  end if;

  -- Audit (TASARIM KARARI 4 — İSTİSNA): diff amount+category TAŞIR
  -- (description YİNE YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.saved', 'expense', v_expense_id,
          jsonb_build_object('expense_id', v_expense_id, 'amount', v_amount, 'category', v_category));

  return v_expense_id;
end;
$$;

create or replace function public.delete_expense(
  p_org uuid,
  p_expense uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_expense expenses%rowtype;
begin
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi — DELETED_AT filtresi YOK (silik satırı da
  -- BULABİLMEK gerekir, aksi halde "zaten silik" durumunu ayırt edemeyiz —
  -- id/org yanlışsa gecersiz_girdi, id/org doğru ama zaten silikse
  -- gecersiz_durum, ikisi FARKLI hata kodu taşır, delete_child_contact/
  -- resolve_absence_notice kalıbı AYNEN).
  select * into v_expense from expenses
   where id = p_expense and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_expense.deleted_at is not null then
    raise exception 'gecersiz_durum';
  end if;

  update expenses set deleted_at = now() where id = p_expense and organization_id = p_org;

  -- Audit (TASARIM KARARI 4 — İSTİSNA, save_expense İLE AYNI gerekçe): diff
  -- amount+category (SİLİNMEDEN ÖNCEKİ değerler — v_expense zaten FOR UPDATE
  -- ile okundu) taşır.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.deleted', 'expense', p_expense,
          jsonb_build_object('expense_id', p_expense, 'amount', v_expense.amount, 'category', v_expense.category));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260805210000_evrak_sema.sql — set_child_document
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_child_document(
  p_org uuid,
  p_child uuid,
  p_doc_type text,
  p_submitted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- ÜÇ KAPI 1: Rol — owner/admin (org geneli) veya teacher (rol-özel daraltma
  -- aşağıda, org-korelasyondan SONRA) yazabilir; parent HİÇ YAZAMAZ.
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — p_doc_type tablo CHECK'iyle BİREBİR aynı 8 slug'dan
  -- biri olmalı (savunma derinliği: RPC seviyesinde 'gecersiz_girdi' ile
  -- erken reddeder, aksi halde tablo CHECK'i 23514 ile düşerdi). p_submitted
  -- zaten boolean parametre tipiyle güvence altında, ayrı doğrulama gerekmez.
  if p_doc_type is null or p_doc_type not in (
    'anne-foto', 'baba-foto', 'ucuncu-kisi-teslim', 'asi-karti',
    'veli-sozlesmesi', 'acil-durum-formu', 'ogrenci-bilgi-formu', 'kvkk-onayi'
  ) then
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
  -- (save_health_profile'daki AYNI ifade).
  if v_role = 'teacher' and p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Upsert — TASARIM KARARI 3: file_path'e HİÇ dokunulmaz (ON CONFLICT DO
  -- UPDATE SET listesinde YOK), yalnız is_submitted + updated_by değişir
  -- (updated_at: set_updated_at trigger'ı otomatik now() yazar).
  insert into child_documents (organization_id, child_id, doc_type, is_submitted, updated_by)
  values (p_org, p_child, p_doc_type, p_submitted, auth.uid())
  on conflict (organization_id, child_id, doc_type) do update set
    is_submitted = excluded.is_submitted,
    updated_by = excluded.updated_by;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız doc_type + yeni
  -- durum (dosya yolu/isim asla YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'child_document.updated', 'child_document', p_child,
          jsonb_build_object('doc_type', p_doc_type, 'is_submitted', p_submitted));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260807120000_yoklama_rapor_rol_kapisi.sql — save_attendance /
-- save_daily_reports. Fonksiyon ADINA göre eşleme (brief AYNEN doğrulandı):
-- yoklama → attendance.take (owner,admin,teacher), rapor → report.write
-- (owner,admin,teacher) — küme eşit, anahtar fonksiyonun KENDİ DOMAİNİNE göre
-- ayrıştırılır (role_can.sql'de İKİ ayrı anahtar, AYNI rol kümesi).
-- ════════════════════════════════════════════════════════════════════

-- SECURITY INVOKER (bilerek): RLS erişim kontrolü olarak DEVREDE — teacher yalnız
-- kendi sınıfına yazabilir (03_operations politikaları). Bu fonksiyon İŞ KURALI
-- katmanıdır: doğrulama + tutarlılık + toplu upsert tek transaction (§4 işbölümü).
create or replace function public.save_attendance(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_org uuid;
  v_class uuid;
  v_date date;
  v_role text;
  v_entry jsonb;
  v_child uuid;
  v_status text;
  v_picked_up uuid;
  v_check_in timestamptz;
  v_check_out timestamptz;
  v_seen_children uuid[] := '{}';
  v_count integer := 0;
begin
  -- Bozuk biçimli uuid/tarih (22P02/22007/22008) ham hata olarak sızmasın —
  -- iş kuralı sözleşmesi (Global Kısıtlar: SQL raise exception '<literal>')
  -- her zaman üstündür; hakemlik düzeltmesi (bkz. rapor Görev 2 EK).
  begin
    v_org := (p->>'organization_id')::uuid;
    v_class := (p->>'class_id')::uuid;
    v_date := (p->>'date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_class is null or v_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  -- +1 gün tolerans: İstanbul (UTC+3) gece 00-03 arasında current_date (UTC) geride kalır.
  if v_date > current_date + 1 then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(p->'entries') is distinct from 'array'
     or jsonb_array_length(p->'entries') = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- v1.1 G3 — açık rol kapısı (derinlemesine savunma, D2-14b takip görevi):
  -- RLS görünürlük kontrolü AŞAĞIDA AYNEN durur; bu kapı rol-dışı çağıranı
  -- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür.
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'attendance.take') then
    raise exception 'yetkisiz';
  end if;

  -- Sınıf çağırana RLS altında görünür olmalı: cross-tenant, atanmamış-teacher,
  -- parent, suspended → satır görünmez → yetkisiz (bilgi sızdırmayan doğal literal).
  if not exists (
    select 1 from classes
    where id = v_class and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  for v_entry in select * from jsonb_array_elements(p->'entries') loop
    -- Bozuk biçimli child_id/picked_up_by/check_in_at/check_out_at → gecersiz_girdi
    -- (sınıf kontrolünden SONRAKİ yol da dahil — hakemlik düzeltmesi).
    begin
      v_child := (v_entry->>'child_id')::uuid;
      v_status := v_entry->>'status';
      v_picked_up := (v_entry->>'picked_up_by')::uuid;
      v_check_in := (v_entry->>'check_in_at')::timestamptz;
      v_check_out := (v_entry->>'check_out_at')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
      raise exception 'gecersiz_girdi';
    end;

    if v_child is null or v_status is null
       or v_status not in ('present','absent','late','excused') then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: iyi biçimli bir yoklama listesinde çocuk tekildir —
    -- aksi halde dönüş değeri ("yazılan satır sayısı" sözleşmesi) yanlış
    -- sayılır (upsert aynı satırı ikinci kez "yazar" gibi sayardı; hakemlik
    -- düzeltmesi).
    if v_child = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child);

    if not exists (
      select 1 from children
      where id = v_child and organization_id = v_org
        and class_id = v_class and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    if v_picked_up is not null and not exists (
      select 1 from child_guardians
      where child_id = v_child and guardian_id = v_picked_up
        and organization_id = v_org and can_pickup = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    insert into attendance (organization_id, child_id, class_id, date, status,
                            check_in_at, check_out_at, picked_up_by, note, recorded_by)
    values (v_org, v_child, v_class, v_date, v_status,
            v_check_in, v_check_out,
            v_picked_up,
            nullif(trim(coalesce(v_entry->>'note','')), ''),
            auth.uid())
    on conflict (child_id, date) do update set
      status = excluded.status,
      class_id = excluded.class_id,
      check_in_at = excluded.check_in_at,
      check_out_at = excluded.check_out_at,
      picked_up_by = excluded.picked_up_by,
      note = excluded.note,
      recorded_by = excluded.recorded_by;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- SECURITY INVOKER (bilerek): RLS erişim kontrolü olarak DEVREDE — teacher
-- yalnız kendi sınıfına (current_teacher_child_ids() üzerinden) yazabilir
-- (daily_reports_insert/update politikaları, 03_operations). Bu fonksiyon
-- İŞ KURALI katmanıdır: alan doğrulaması + yayın kuralı + toplu upsert tek
-- transaction (§4 işbölümü) — save_attendance ile aynı işbölümü.
create or replace function public.save_daily_reports(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_org uuid;
  v_class uuid;
  v_date date;
  v_role text;
  v_entry jsonb;
  v_child uuid;
  v_mood text;
  v_meals jsonb;
  v_meal_key text;
  v_meal_val text;
  v_nap_start time;
  v_nap_end time;
  v_toilet jsonb;
  v_toilet_count int;
  v_toilet_notes text;
  v_activities text;
  v_teacher_note text;
  v_photo_urls jsonb;
  v_photo_elem jsonb;
  v_photo_text text;
  v_photo_arr text[];
  v_publish boolean;
  v_seen_children uuid[] := '{}';
  v_count integer := 0;
begin
  -- Bozuk biçimli uuid/tarih (22P02/22007/22008) ham hata olarak sızmasın —
  -- iş kuralı sözleşmesi (Global Kısıtlar: SQL raise exception '<literal>')
  -- her zaman üstündür (A9 dersi AYNEN).
  begin
    v_org := (p->>'organization_id')::uuid;
    v_class := (p->>'class_id')::uuid;
    v_date := (p->>'date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_class is null or v_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  -- +1 gün tolerans: İstanbul (UTC+3) gece 00-03 arasında current_date (UTC) geride kalır.
  if v_date > current_date + 1 then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(p->'entries') is distinct from 'array'
     or jsonb_array_length(p->'entries') = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- v1.1 G3 — açık rol kapısı (derinlemesine savunma, D2-14b takip görevi):
  -- RLS görünürlük kontrolü AŞAĞIDA AYNEN durur; bu kapı rol-dışı çağıranı
  -- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür.
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'report.write') then
    raise exception 'yetkisiz';
  end if;

  -- Sınıf çağırana RLS altında görünür olmalı: cross-tenant, atanmamış-teacher,
  -- parent, suspended → satır görünmez → yetkisiz (bilgi sızdırmayan doğal literal).
  if not exists (
    select 1 from classes
    where id = v_class and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  for v_entry in select * from jsonb_array_elements(p->'entries') loop
    -- Bozuk biçimli child_id → gecersiz_girdi (sınıf kontrolünden SONRAKİ
    -- yol da dahil — A9 hakemlik düzeltmesiyle aynı ilke).
    begin
      v_child := (v_entry->>'child_id')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_child is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: iyi biçimli bir rapor listesinde çocuk tekildir —
    -- aksi halde dönüş değeri ("yazılan satır sayısı" sözleşmesi) yanlış
    -- sayılır (A9 dersi AYNEN).
    if v_child = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child);

    if not exists (
      select 1 from children
      where id = v_child and organization_id = v_org
        and class_id = v_class and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    -- mood: fonksiyon seviyesinde de doğrulanır (CHECK kısıtı son savunma hattı).
    v_mood := v_entry->>'mood';
    if v_mood is not null and v_mood not in ('happy','normal','sad','sick') then
      raise exception 'gecersiz_girdi';
    end if;

    -- meals: yalnız ('breakfast','lunch','snack') anahtarları OLABİLİR ve
    -- değerleri ('all','some','none') İÇİNDE OLMALI; bilinmeyen anahtar da reddedilir.
    v_meals := coalesce(v_entry->'meals', '{}'::jsonb);
    if jsonb_typeof(v_meals) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    for v_meal_key, v_meal_val in select key, value from jsonb_each_text(v_meals) loop
      if v_meal_key not in ('breakfast','lunch','snack')
         or v_meal_val not in ('all','some','none') then
        raise exception 'gecersiz_girdi';
      end if;
    end loop;

    -- nap_start/nap_end: time cast'i sarmalı blokta; nap_end < nap_start → gecersiz_girdi.
    begin
      v_nap_start := nullif(v_entry->>'nap_start', '')::time;
      v_nap_end := nullif(v_entry->>'nap_end', '')::time;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_nap_start is not null and v_nap_end is not null and v_nap_end < v_nap_start then
      raise exception 'gecersiz_girdi';
    end if;

    -- toilet: 'count' varsa int 0..20; 'notes' varsa ≤200 karakter.
    v_toilet := coalesce(v_entry->'toilet', '{}'::jsonb);
    if jsonb_typeof(v_toilet) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    begin
      v_toilet_count := nullif(v_toilet->>'count', '')::int;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_toilet_count is not null and (v_toilet_count < 0 or v_toilet_count > 20) then
      raise exception 'gecersiz_girdi';
    end if;
    v_toilet_notes := nullif(trim(coalesce(v_toilet->>'notes', '')), '');
    if v_toilet_notes is not null and length(v_toilet_notes) > 200 then
      raise exception 'gecersiz_girdi';
    end if;

    -- activities / teacher_note: ≤2000 karakter (trim sonrası; nullif '').
    v_activities := nullif(trim(coalesce(v_entry->>'activities', '')), '');
    if v_activities is not null and length(v_activities) > 2000 then
      raise exception 'gecersiz_girdi';
    end if;
    v_teacher_note := nullif(trim(coalesce(v_entry->>'teacher_note', '')), '');
    if v_teacher_note is not null and length(v_teacher_note) > 2000 then
      raise exception 'gecersiz_girdi';
    end if;

    -- photo_urls: jsonb dizi ≤3; HER eleman text ve
    -- (v_org::text || '/' || v_child::text || '/') ÖNEKİYLE başlamalı
    -- (cross-org/cross-child yol enjeksiyonu reddi).
    v_photo_urls := coalesce(v_entry->'photo_urls', '[]'::jsonb);
    if jsonb_typeof(v_photo_urls) is distinct from 'array'
       or jsonb_array_length(v_photo_urls) > 3 then
      raise exception 'gecersiz_girdi';
    end if;
    v_photo_arr := '{}'::text[];
    for v_photo_elem in select * from jsonb_array_elements(v_photo_urls) loop
      if jsonb_typeof(v_photo_elem) is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_photo_text := v_photo_elem #>> '{}';
      if v_photo_text is null or not starts_with(v_photo_text, v_org::text || '/' || v_child::text || '/') then
        raise exception 'gecersiz_girdi';
      end if;
      v_photo_arr := array_append(v_photo_arr, v_photo_text);
    end loop;

    -- publish: bozuk biçimli değer de sarmalı cast kuralına tabi.
    begin
      v_publish := coalesce((v_entry->>'publish')::boolean, false);
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    insert into daily_reports (
      organization_id, child_id, date, mood, meals, nap_start, nap_end, toilet,
      activities, teacher_note, photo_urls, created_by, published_at
    ) values (
      v_org, v_child, v_date, v_mood, v_meals, v_nap_start, v_nap_end, v_toilet,
      v_activities, v_teacher_note, v_photo_arr, auth.uid(),
      case when v_publish then now() else null end
    )
    on conflict (child_id, date) do update set
      mood = excluded.mood,
      meals = excluded.meals,
      nap_start = excluded.nap_start,
      nap_end = excluded.nap_end,
      toilet = excluded.toilet,
      activities = excluded.activities,
      teacher_note = excluded.teacher_note,
      photo_urls = excluded.photo_urls,
      created_by = excluded.created_by,
      -- YAYIN TEK YÖNLÜ: taslağa geri dönüş YOK. `daily_reports.published_at`
      -- HEDEF TABLOYA (mevcut/eski satır) niteliktir — `excluded.published_at` DEĞİL.
      published_at = case
        when v_publish then coalesce(daily_reports.published_at, now())
        else daily_reports.published_at
      end;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260803105000_effective_features.sql — save_fee_plan (KONTROLÖR EKİ madde
-- 1 — Görev 4'te envanter dışı kaldığı tespit edilen tek fees RPC'si;
-- generate_invoices/record_payment/cancel_invoice AYNI dosyada ama ZATEN
-- Görev 4'te merkezileştirildi — SAPMA NOTU 1b/c ile İLİŞKİLİ DEĞİL, bu
-- üçü doğrudan role_can('org.admin') ile — dokunulmadı, sadece save_fee_plan
-- eklendi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_fee_plan(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_plan_id uuid;
  v_is_create boolean;
  v_features jsonb;
  v_name text;
  v_amount numeric(12,2);
  v_period text;
  v_academic_year text;
  v_is_active boolean;
begin
  -- Yalnız organization_id kapılardan ÖNCE ayrıştırılır (kapıların KENDİSİ
  -- buna ihtiyaç duyar). fee_plan_id (ve altındaki tüm alanlar) BİLEREK
  -- kapılardan SONRAYA taşındı — hakemlik düzeltmesi (bkz. rapor EK):
  -- fee_plan_id cast'i kapılardan ÖNCEYDİ, bu yüzden üye OLMAYAN bir
  -- çağıran bozuk biçimli bir fee_plan_id gönderdiğinde `yetkisiz` yerine
  -- `gecersiz_girdi` alıyordu (bilgi sızdıran davranış + generate_invoices'ın
  -- "ayrıştırma kapılardan sonra" tasarımıyla tutarsızlık). Artık İKİ
  -- fonksiyon da BİREBİR aynı sırayı izliyor.
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok (FOUND — A8/A9-1 dersi AYNEN) ──────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok (YENİ — starter planında fees:false) ────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_plan_id := nullif(p->>'fee_plan_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_plan_id is null;

  if not v_is_create and not exists (
    select 1 from fee_plans where id = v_plan_id and organization_id = v_org
  ) then
    raise exception 'plan_bulunamadi';
  end if;

  -- ── Alan doğrulaması ─────────────────────────────────────────────────
  v_name := trim(coalesce(p->>'name', ''));
  if v_name = '' or length(v_name) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_amount := (p->>'amount')::numeric(12,2);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_amount is null or v_amount <= 0 or v_amount > 1000000 then
    raise exception 'gecersiz_girdi';
  end if;

  v_period := p->>'period';
  if v_period is null or v_period not in ('monthly','term','yearly') then
    raise exception 'gecersiz_girdi';
  end if;

  v_academic_year := nullif(trim(coalesce(p->>'academic_year', '')), '');

  begin
    v_is_active := coalesce((p->>'is_active')::boolean, true);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- ── INSERT / UPDATE ──────────────────────────────────────────────────
  if v_is_create then
    insert into fee_plans (organization_id, name, amount, period, academic_year, is_active)
    values (v_org, v_name, v_amount, v_period, v_academic_year, v_is_active)
    returning id into v_plan_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'fee_plan.created', 'fee_plan', v_plan_id,
            jsonb_build_object('name', v_name, 'amount', v_amount, 'period', v_period));
  else
    update fee_plans set
      name = v_name,
      amount = v_amount,
      period = v_period,
      academic_year = v_academic_year,
      is_active = v_is_active
    where id = v_plan_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'fee_plan.updated', 'fee_plan', v_plan_id,
            jsonb_build_object('name', v_name, 'amount', v_amount, 'period', v_period));
  end if;

  return v_plan_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- storage — report-photos (inceleme bulgusu f): 20260731100000_daily_
-- reports.sql:242-276 — R1 (policy kalıbı, coalesce biçimi). Bucket_id/
-- path koşulları ve teacher-of-child OR dalı AYNEN korundu — yalnız
-- rol-listesi parçası `public.role_can(..., 'org.admin')`'e taşındı
-- (kardeş bucket child_photos'un Görev 3 dönüşümüyle AYNI anahtar).
-- ════════════════════════════════════════════════════════════════════

drop policy "report_photos_select" on storage.objects;
create policy "report_photos_select" on storage.objects
  for select using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
    )
  );

drop policy "report_photos_insert" on storage.objects;
create policy "report_photos_insert" on storage.objects
  for insert with check (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
    )
  );

drop policy "report_photos_update" on storage.objects;
create policy "report_photos_update" on storage.objects
  for update using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
    )
  );

drop policy "report_photos_delete" on storage.objects;
create policy "report_photos_delete" on storage.objects
  for delete using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
    )
  );
