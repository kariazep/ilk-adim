-- G20 Faz 3b (Blok A) — 7 SECURITY DEFINER okuma RPC'sine lokasyon filtresi
-- (S5). Bu RPC'ler RLS'i atladığı için Faz 2'nin izolasyonu yarım kaldı: bir
-- lokasyona atanmış personel RPC üzerinden başka lokasyonun verisini
-- OKUYABİLİYORDU. Yeni parametre YOK — `current_location_ids(org)` owner ve
-- çoklu-atamalı kullanıcı için zaten TÜM lokasyonları döndürdüğünden
-- konsolide görünüm otomatik doğru kalır; tek-lokasyonlu okulda/atamasız
-- personelde davranış SESSİZCE fail-closed daralır (ataması olmayan personel
-- boş sonuç alır — kasıtlı, Faz 1/2'nin otomatik ataması bunu zaten önler).
--
-- K1 (kapı konumu): lokasyon koşulu mevcut TÜM kapılardan SONRA, sorgunun
-- WHERE'ine eklendi — kapı sırası/hata kodları DEĞİŞMEDİ.
-- K2 (veli kilidi): `get_child_health_summary` CERRAHİ — guardian dalı
-- lokasyon koşulundan MUAF (aşağıda gerekçeli). Diğer 6 RPC'nin rol kapısı
-- zaten `parent`'ı reddediyor (bu migration'da doğrulandı, K2 taraması
-- rapora yazıldı).
-- K3 (gövde korunumu): her fonksiyon `create or replace` ile yeniden yazıldı,
-- gövdenin geri kalanı (yorumlar dahil) AYNEN korundu.
--
-- Kaynak: G20 Faz 3b görev kartı (Opus) Blok A.
--
-- GERİ ALMA:
--   Her RPC için önceki (lokasyon filtresiz) tanım aşağıdaki dosya:satırdadır
--   — oradan `create or replace function` ile geri yükle:
--     accounting_children_list      20260808200000_muhasebe_cocuk_listesi_class_id.sql:33-63
--     get_finance_summary           20260808150000_merkez_rpc_operasyon.sql:1786-1901
--     get_development_stats         20260808150000_merkez_rpc_operasyon.sql:449-585
--     get_org_health_roster         20260808150000_merkez_rpc_operasyon.sql:387-443
--     get_org_health_consent_status 20260805180000_saglik_liste_rpc.sql:26-62
--     get_org_route_child_counts    20260808150000_merkez_rpc_operasyon.sql:1751-1778
--     get_child_health_summary      20260808150000_merkez_rpc_operasyon.sql:313-380

-- ════════════════════════════════════════════════════════════════════
-- 1. accounting_children_list — kaynak: 20260808200000_muhasebe_cocuk_
--    listesi_class_id.sql:33. Dönüş tipi DEĞİŞMEDİĞİ için `create or
--    replace` yeterli (DROP+CREATE gerekmez).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.accounting_children_list(p_org uuid)
returns table (
  child_id uuid, full_name text, class_id uuid, class_name text,
  guardian_name text, guardian_phone text, guardian_email text
)
language plpgsql stable security definer set search_path = public as $$
begin
  -- KAPI 1: org üyeliği
  if p_org not in (select public.current_org_ids()) then
    raise exception 'yetkisiz';
  end if;
  -- KAPI 2: rol/izin (merkezî matris)
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'children.finance') then
    raise exception 'yetkisiz';
  end if;
  -- KAPI 3: org izolasyonu sorgunun kendisinde (where organization_id = p_org)
  return query
    select c.id,
           (c.first_name || ' ' || c.last_name),
           c.class_id,
           cl.name,
           g.full_name, g.phone, g.email
    from children c
    left join classes cl on cl.id = c.class_id
    left join child_guardians cg on cg.child_id = c.id and cg.is_primary
    left join guardians g on g.id = cg.guardian_id
    where c.organization_id = p_org
      and c.deleted_at is null
      and c.status = 'active'
      -- G20 Faz 3b (S5) — lokasyon filtresi.
      and c.location_id in (select public.current_location_ids(p_org))
    order by c.first_name, c.last_name;
end; $$;

grant execute on function public.accounting_children_list(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_finance_summary — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1786.
--    5 AYRI sorgu filtrelenir (gelir/gider/aylık-serinin-iki-alt-sorgusu/
--    kategori-dağılımı/tahsilat-oranı) — biri atlanırsa rapor tutarsız olur.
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
  -- G20 Faz 3b (S5): payments.location_id filtrelenir (1/5).
  select coalesce(sum(p.amount), 0)::numeric(12,2) into v_toplam_gelir
  from payments p
  join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
  where p.organization_id = p_org
    and p.paid_at between p_start and p_end
    and p.location_id in (select public.current_location_ids(p_org));

  -- Gider: expenses.expense_date aralıkta, silik hariç.
  -- G20 Faz 3b (S5): expenses.location_id filtrelenir (2/5).
  select coalesce(sum(e.amount), 0)::numeric(12,2) into v_toplam_gider
  from expenses e
  where e.organization_id = p_org
    and e.deleted_at is null
    and e.expense_date between p_start and p_end
    and e.location_id in (select public.current_location_ids(p_org));

  -- Aylık seri: p_start-p_end arasındaki HER ay (veri yoksa 0/0) —
  -- generate_series ay-kesin sınırları kapsar (TASARIM KARARI 8).
  -- G20 Faz 3b (S5): iki alt sorgu (payments/expenses) filtrelenir (3-4/5).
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
      and p.location_id in (select public.current_location_ids(p_org))
    group by date_trunc('month', p.paid_at::timestamp)
  ) g on g.ay = mo.ay
  left join (
    select date_trunc('month', e.expense_date::timestamp) as ay, sum(e.amount)::numeric(12,2) as gider
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
      and e.location_id in (select public.current_location_ids(p_org))
    group by date_trunc('month', e.expense_date::timestamp)
  ) gd on gd.ay = mo.ay;

  -- Kategori dağılımı: yalnız o aralıkta gideri OLAN kategoriler (TASARIM
  -- KARARI 8) — tutara göre azalan sıra (kaynağın BarChart'ı da sıralı
  -- görünmesi için değil, deterministik bir sunum sırası için).
  -- G20 Faz 3b (S5): expenses.location_id filtrelenir (5/5... kategori).
  select coalesce(
    jsonb_agg(jsonb_build_object('category', category, 'toplam', toplam) order by toplam desc),
    '[]'::jsonb
  ) into v_kategori
  from (
    select e.category as category, sum(e.amount)::numeric(12,2) as toplam
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
      and e.location_id in (select public.current_location_ids(p_org))
    group by e.category
  ) k;

  -- Tahsilat oranı (TASARIM KARARI 8 — KAYNAKTAN SAPMA belgeli): aralıktaki
  -- (due_date ile), cancelled HARİÇ invoices'ta paid+partial olanların amount
  -- toplamı / TÜMÜNÜN amount toplamı.
  -- G20 Faz 3b (S5): invoices.location_id filtrelenir (son alt sorgu).
  select coalesce(sum(i.amount) filter (where i.status in ('paid', 'partial')), 0)::numeric(12,2),
         coalesce(sum(i.amount), 0)::numeric(12,2)
    into v_collected_toplam, v_due_toplam
  from invoices i
  where i.organization_id = p_org
    and i.deleted_at is null
    and i.status <> 'cancelled'
    and i.due_date between p_start and p_end
    and i.location_id in (select public.current_location_ids(p_org));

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
-- 3. get_development_stats — kaynak: 20260808150000_merkez_rpc_operasyon.sql:449.
--    Org-korelasyon guard'ı ("children") + attendance + daily_reports'un
--    TÜM sorgu noktaları filtrelenir (5 ayrı daily_reports sorgusu dahil —
--    get_finance_summary'nin "hepsine ekle" ilkesiyle AYNI titizlik).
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

  -- Org-korelasyon guard'ı. G20 Faz 3b (S5): lokasyon koşulu buraya da
  -- eklendi — çağıranın erişemediği lokasyondaki bir çocuk için erken
  -- 'yetkisiz' (aynı hata kodu, mevcut org-korelasyon deseniyle simetrik).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
      and location_id in (select public.current_location_ids(p_org))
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
  -- G20 Faz 3b (S5): attendance.location_id filtrelenir.
  select
    count(*),
    count(*) filter (where status = 'present'),
    count(*) filter (where status = 'absent'),
    count(*) filter (where status = 'excused')
    into v_days_with_attendance, v_present_days, v_absent_days, v_excused_days
  from attendance
  where organization_id = p_org and child_id = p_child and date between p_start and p_end
    and location_id in (select public.current_location_ids(p_org));

  v_attendance_rate := case
    when v_days_with_attendance > 0 then round((v_present_days * 100.0) / v_days_with_attendance)
    else 0
  end;

  -- ── daily_reports (TASARIM KARARI 4: YALNIZ published_at is not null) ──
  -- G20 Faz 3b (S5): daily_reports.location_id filtrelenir — bu tablonun
  -- BEŞ sorgu noktasının HEPSİNE eklendi (biri atlanırsa istatistik tutarsız
  -- kalır).
  select count(*) into v_days_with_reports
  from daily_reports
  where organization_id = p_org and child_id = p_child and date between p_start and p_end
    and published_at is not null
    and location_id in (select public.current_location_ids(p_org));

  select coalesce(jsonb_object_agg(mood, cnt), '{}'::jsonb) into v_mood_counts
  from (
    select mood, count(*) as cnt
    from daily_reports
    where organization_id = p_org and child_id = p_child and date between p_start and p_end
      and published_at is not null and mood is not null
      and location_id in (select public.current_location_ids(p_org))
    group by mood
  ) m;

  -- sleep_counts (TASARIM KARARI 3: nap_start dolu/boş ikili kova).
  select coalesce(jsonb_object_agg(bucket, cnt), '{}'::jsonb) into v_sleep_counts
  from (
    select (case when nap_start is not null then 'uyudu' else 'uyumadi' end) as bucket, count(*) as cnt
    from daily_reports
    where organization_id = p_org and child_id = p_child and date between p_start and p_end
      and published_at is not null
      and location_id in (select public.current_location_ids(p_org))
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
      and dr.location_id in (select public.current_location_ids(p_org))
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
      and location_id in (select public.current_location_ids(p_org))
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
-- 4. get_org_health_roster — kaynak: 20260808150000_merkez_rpc_operasyon.sql:387.
--    Filtre yalnız `c.location_id`'ye eklenir — `classes` LEFT JOIN ile
--    yalnız ENRİCHMENT verisi taşıyor (sınıf adı/renk/shift), erişim kararı
--    çocuğun kendi satırında; `cl` üzerine AYRI bir filtre KOYULMAZ (LEFT
--    JOIN'de sınıfsız çocuk için `cl.location_id` NULL olur, `NULL in (…)`
--    UNKNOWN döner ve WHERE'de YANLIŞLIKLA o satırı da eler — bu güvenlik
--    açığı DEĞİL ama YANLIŞ pozitif ret olurdu, TASARIM KARARI 5'in "önce
--    NULL/eksik-anahtar sonra…" fail-closed dersiyle SİMETRİK bir ters-tuzak).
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
    -- G20 Faz 3b (S5) — lokasyon filtresi.
    and c.location_id in (select public.current_location_ids(p_org))
  order by c.first_name, c.last_name;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. get_org_health_consent_status — kaynak: 20260805180000_saglik_liste_rpc.sql:26.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_org_health_consent_status(p_org uuid)
returns table (child_id uuid, riza_var boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: yalnız owner/admin (org geneli) veya teacher (aşağıda kendi
  -- sınıfına daraltılır) — save_health_profile'ın rol kapısıyla AYNI üçlü.
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  return query
  select
    c.id,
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
  where c.organization_id = p_org
    and c.deleted_at is null
    and (
      v_role in ('owner', 'admin')
      or c.id in (select public.current_teacher_child_ids())
    )
    -- G20 Faz 3b (S5) — lokasyon filtresi.
    and c.location_id in (select public.current_location_ids(p_org));
end;
$$;

revoke execute on function public.get_org_health_consent_status(uuid) from public;
grant execute on function public.get_org_health_consent_status(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. get_org_route_child_counts — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1751.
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
    -- G20 Faz 3b (S5) — lokasyon filtresi.
    and c.location_id in (select public.current_location_ids(p_org))
  group by c.service_route_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 7. get_child_health_summary (K2 CERRAHİ) — kaynak: 20260808150000_
--    merkez_rpc_operasyon.sql:313. Lokasyon koşulu YALNIZ v_is_staff dalına
--    (org.admin VEYA teacher-of-child) eklenir; v_is_guardian dalı (parent)
--    DEĞİŞMEDİ — Faz 2'nin cerrahi 5 policy'siyle AYNI ilke: `current_
--    location_ids` veli için BOŞ küme döner, tüm gövdeye uygulanırsa veli
--    kilitlenir (plan §Faz 0 "Veli kilidi" anti-pattern'i).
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

  -- G20 Faz 3b (S5, K2 CERRAHİ) — lokasyon kapısı YALNIZ v_is_staff dalına:
  -- guardian (v_is_guardian) BU KONTROLE HİÇ GİRMEZ, current_location_ids
  -- parent için boş küme döneceğinden tüm gövdeye uygulanırsa veli kendi
  -- çocuğunun sağlık özetini bile göremezdi.
  if v_is_staff and not exists (
    select 1 from children where id = p_child and organization_id = p_org
      and location_id in (select public.current_location_ids(p_org))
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
