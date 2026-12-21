-- Dalga 3 (sağlık & kayıt) Görev 8 — development_reports şeması (taslak/yayın
-- durum makinesi) + save_development_report / publish_development_report /
-- get_development_stats RPC'leri. Kaynak: .superpowers/sdd/2026-08-05-dalga-3-
-- saglik-kayit/gorev-8-brief.md (Görev 8 Adım 1). Bu görevde RIZA KAPISI YOK
-- (orkestratör devir notu — gelişim raporu yoklama/karne AGREGASI, sağlık
-- verisi değil); ÜÇ KAPI (rol+abonelik+girdi) standart.
--
-- TASARIM KARARI 1 (rol kapısı — log_medication/send_message emsali): yalnız
-- teacher yazar/yayınlar; owner/admin YAZAMAZ (brief Adım 1 "teacher-of-child"
-- ifadesi, log_medication TASARIM KARARI 3'teki AYNI ilke — gelişim raporu
-- hazırlamak öğretmenin operasyonel işidir). owner/admin yine de SELECT'te
-- görür (child_health_profiles/medication_logs staff_select emsali — yazma
-- kısıtı görme kısıtı DEĞİLDİR).
--
-- TASARIM KARARI 2 (publish'te de abonelik kapısı): resolve_kvkk_request
-- (durum-makinesi emsali) bir "resolve" adımında abonelik_yok kontrolü
-- TAŞIMIYOR (yalnız create_kvkk_request'te var) — ANCAK Global Kısıtlar'daki
-- "her domain değişikliğinde ÜÇ KAPI" kuralı bu görevin devir notunda AÇIKÇA
-- yinelendiğinden ve save/publish ikisi de birer YAZMA RPC'si olduğundan,
-- tutarlılık için publish_development_report da abonelik kapısını taşır
-- (rapora taşınacak sapma — bkz. gorev-8-report.md).
--
-- TASARIM KARARI 3 (get_development_stats alan uyarlaması — "kaynak sayımı
-- spec'i yener" D2 dersi, ANCAK burada sayım değil ŞEMA farkı): İlkadım
-- (4ff0a4c) computeDevelopmentStats, Student.dailyReports üzerinde çalışırdı
-- — o modeldeki DailyReport.sleep ('Uyumadı'/'Az Uyudu'/...) ve .meals (TEK
-- alan: 'Yemedi'/'Az Yedi'/'Hepsini Bitirdi') alanları, BU depoda (Aşama 10
-- migration'ı, 20260727223254_operations.sql) HİÇ VAR OLMADI — güncel
-- `daily_reports` şeması meals'i üç ayrı öğüne (breakfast/lunch/snack,
-- all/some/none) böler ve "uyku kalitesi" yerine yalnız nap_start/nap_end
-- (saat aralığı) tutar. Bu yüzden:
--   sleep_counts: nap_start dolu/boş ikili kovaya indirgenir ('uyudu'/
--     'uyumadi') — orijinal 4 seviyeli kalite skalasının BU şemada karşılığı
--     yok, en yakın anlamlı uyarlama "öğlen uykusu alıp almadığı"dır.
--   food_counts: üç öğün alanının (breakfast/lunch/snack) all/some/none
--     değerleri TEK bir sayaçta birleştirilir (öğün ayrımı olmadan, orijinal
--     tek "meals" alanının değer kümesiyle AYNI sözlük: yalnız etiketler
--     farklı — burada ham all/some/none, orijinalde Türkçe etiketti).
-- activity_highlights/teacher_notes doğrudan çevrilir (activities/teacher_note
-- tekil text alanlar, orijinaldeki activity/notes'un BİREBİR karşılığı) — YALNIZ
-- brief'in ek talimatı gereği (Adım 1: "metin kırpma ≤200") her iki listedeki
-- öğeler 200 karaktere kırpılır (orijinal computeDevelopmentStats'ta YOK).
--
-- TASARIM KARARI 4 (daily_reports agregası yalnız YAYINLANMIŞ satırlar —
-- orkestratör devir notu, BAĞLAYICI): "taslak karne veliye asla görünmez"
-- kuralıyla (§11.2 #14, daily_reports_select RLS'i) tutarlı olmak için
-- get_development_stats'ın days_with_reports/mood_counts/sleep_counts/
-- food_counts/activity_highlights/teacher_notes hesaplarının TAMAMI yalnız
-- `published_at is not null` satırlarını sayar — attendance'ta böyle bir
-- taslak/yayın ayrımı YOK (attendance hep "kesin" kayıttır), bu yüzden
-- attendance agregaları published_at filtresine TABİ DEĞİL.

-- ════════════════════════════════════════════════════════════════════
-- 1. development_reports tablosu — organization_id İLK kolon; status
--    CHECK draft|published; index (child_id, status) (brief AYNEN).
-- ════════════════════════════════════════════════════════════════════

create table development_reports (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  body text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint development_reports_period_check check (period_end >= period_start),
  constraint development_reports_body_check check (char_length(body) <= 10000)
);
create index on development_reports (organization_id);
create index development_reports_child_status_idx on development_reports (child_id, status);

create trigger set_updated_at before update on public.development_reports
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: owner/admin (org) + teacher-of-child (durumdan bağımsız,
--    kendi taslağı DAHİL) + guardian-of-child YALNIZ status='published'
--    (child_health_profiles/medication_logs'taki "ayrı-policy-OR'lanır"
--    kalıbı AYNEN). Yazma policy'si HİÇ YOK — yalnız SECURITY DEFINER
--    RPC'ler (fonksiyon sahibi olarak RLS'i zaten atlar).
-- ════════════════════════════════════════════════════════════════════

alter table development_reports enable row level security;

create policy "development_reports_staff_select" on development_reports
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "development_reports_teacher_select" on development_reports
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
  );

create policy "development_reports_guardian_select" on development_reports
  for select using (
    status = 'published'
    and child_id in (select public.current_guardian_child_ids())
  );

-- Yalnız SELECT grant'ı — INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz
-- (medication_logs/messages İLE AYNI "GRANT seviyesinde kilit" kalıbı).
grant select on development_reports to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_development_report(p_org, p_child, p_period_start, p_period_end,
--    p_body, p_report default null) returns uuid — ÜÇ KAPI (rol + abonelik +
--    girdi). p_report null → yeni taslak; dolu → o taslağın SAHİBİ olduğu
--    kayıt (aynı org+child) güncellenir — status zaten 'published' ise
--    'gecersiz_durum' (yayınlanmış rapor bir daha taslak gibi düzenlenemez).
--    Kapı sırası: rol(dar, yalnız teacher) → abonelik → girdi(tarih sırası +
--    body uzunluğu) → org-korelasyon guard'ı → rol-özel daraltma (teacher
--    kendi sınıfı) → insert/update (audit YOK — yalnız publish audit'lenir).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_development_report(
  p_org uuid,
  p_child uuid,
  p_period_start date,
  p_period_end date,
  p_body text,
  p_report uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_body text := trim(coalesce(p_body, ''));
  v_existing development_reports%rowtype;
  v_report_id uuid;
begin
  -- KAPI 1: Rol — yalnız teacher yazabilir (TASARIM KARARI 1). owner/admin
  -- DAHİL başka hiçbir rol bu kapıdan geçemez.
  if v_role <> 'teacher' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — dönem sırası (period_end >= period_start, tablo CHECK'inin
  -- RPC seviyesi aynası) + body ≤10000 (@shared/development gelisimRaporuSchema
  -- ile birebir).
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_body) > 10000 then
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

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir.
  if p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  if p_report is null then
    insert into development_reports (organization_id, child_id, period_start, period_end, body, created_by)
    values (p_org, p_child, p_period_start, p_period_end, v_body, auth.uid())
    returning id into v_report_id;
  else
    -- FOR UPDATE: satır kilidi (resolve_kvkk_request/publish_development_report
    -- İLE AYNI TOCTOU sigortası).
    select * into v_existing from development_reports
     where id = p_report and organization_id = p_org and child_id = p_child
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    if v_existing.status <> 'draft' then
      raise exception 'gecersiz_durum';
    end if;

    update development_reports
       set period_start = p_period_start,
           period_end = p_period_end,
           body = v_body
     where id = p_report;

    v_report_id := p_report;
  end if;

  return v_report_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. publish_development_report(p_org, p_report) returns void — teacher-of-
--    child ÜÇ KAPI (TASARIM KARARI 2) + durum-makinesi (draft → published).
--    p_child parametresi YOK (brief imzası) — hedef çocuk kayıttan okunur,
--    rol-özel daraltma FOR UPDATE'ten SONRA uygulanır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.publish_development_report(p_org uuid, p_report uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_report development_reports%rowtype;
begin
  -- KAPI 1: Rol.
  if v_role <> 'teacher' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 2).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request emsali):
  -- kilit olmadan iki eşzamanlı publish çağrısı aynı 'draft' satırı görüp
  -- ikisi de status kontrolünü geçebilir.
  select * into v_report from development_reports
   where id = p_report and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğunun raporunu
  -- yayınlayabilir.
  if v_report.child_id not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  if v_report.status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;

  update development_reports
     set status = 'published', published_at = now()
   where id = p_report and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'development_report.published', 'development_report', p_report,
          jsonb_build_object('child_id', v_report.child_id));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. get_development_stats(p_org, p_child, p_start, p_end) returns jsonb —
--    teacher-of-child + owner/admin (brief AYNEN); abonelik kapısı YOK
--    (okuma — get_child_health_summary/unread_summary İLE AYNI emsal, kota
--    tüketmeyen bir görüntüleme). Alan adları İlkadım computeDevelopmentStats
--    (4ff0a4c src/utils/development.ts:15-34) sayaçlarının snake_case'i;
--    uyarlamalar için TASARIM KARARI 3/4 (dosya başlığı).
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
  if v_role not in ('owner', 'admin', 'teacher') then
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
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_development_report(uuid, uuid, date, date, text, uuid) from public;
grant execute on function public.save_development_report(uuid, uuid, date, date, text, uuid) to authenticated, service_role;

revoke execute on function public.publish_development_report(uuid, uuid) from public;
grant execute on function public.publish_development_report(uuid, uuid) to authenticated, service_role;

revoke execute on function public.get_development_stats(uuid, uuid, date, date) from public;
grant execute on function public.get_development_stats(uuid, uuid, date, date) to authenticated, service_role;
