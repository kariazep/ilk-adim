-- G87 Dalga A (Sonnet-A) — analitik raporlar: izin (`analytics.view`) +
-- `announcement_reads` tablosu + `mark_announcements_read` + yoklama/öğrenci
-- toplama RPC'leri (`analytics_attendance`, `analytics_children`). Kaynak:
-- docs/superpowers/specs/2026-09-22-g87-analitik-raporlar-design.md §0 K1-K9,
-- §2.1 (1-5); docs/superpowers/plans/2026-09-22-g87-analitik-raporlar.md
-- "Arayüzler" + "Dalga A — Sonnet-A". İskelet: 20260910100000_g58_child_view_
-- kaldir.sql:37- (role_can gövdesi), 20260815130000_g23_bulten_rpc.sql:580-
-- (mark_bulletin_read kalıbı — parent kapısı + on conflict do nothing),
-- 20260922100000_g72_deneme_bitis_epostasi.sql:55-83 (YENİ TABLO kalıbı: RLS
-- enable + mfa_aal2_kapisi RESTRICTIVE + destek_yazma_bekci statement
-- trigger, grant YOK), 20260921100000_g71_egilim_sistem.sql:26- (DEFINER
-- jsonb toplama RPC üslubu).
--
-- GRANT DURUŞU (G40, CLAUDE.md): `announcement_reads` tablosuna HİÇBİR grant
-- YAZILMAZ (permissive policy da YOK) — tablo postgres sahipliğinde "kimse
-- erişemez" doğar, tüm erişim DEFINER RPC'ler üzerinden (`mark_announcements_
-- read` yazar; okuma Dalga B'nin `analytics_communication`/`analytics_
-- announcements`'ı — 20260924120000, Sonnet-B). `mark_announcements_read`,
-- `analytics_attendance`, `analytics_children` YALNIZ `authenticated`'e G40
-- üçlü revoke ile açılır.
--
-- `role_can`: POLİCY İSTİSNASIDIR (20260910100000_g58_child_view_kaldir.sql
-- başlığındaki G40 notu AYNEN geçerli) — bu migration `create or replace`
-- İLE yalnız TEK `when` dalı ekler, revoke/grant SATIRI YAZMAZ (mevcut ACL —
-- `to authenticated, anon` — `create or replace` ile KORUNUR; yeniden
-- grant yazmak "tek satır ekleme" saflığını bozar ve gereksizdir).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.analytics_children(uuid, date, date, uuid);
--   drop function if exists public.analytics_attendance(uuid, date, date, uuid);
--   drop function if exists public.mark_announcements_read(uuid, uuid[]);
--   drop trigger if exists destek_yazma_bekci on public.announcement_reads;
--   drop policy if exists mfa_aal2_kapisi on public.announcement_reads;
--   drop table if exists public.announcement_reads;
--   role_can: önceki tanım (`analytics.view` dalı YOK, 31 `when` dalı) şu
--     dosya:satırdadır — oradan `create or replace function` ile geri
--     yükle: 20260910100000_g58_child_view_kaldir.sql:37-72.

-- ════════════════════════════════════════════════════════════════════
-- 1. role_can yeniden tanımı — TABAN gövde 20260910100000_g58_child_view_
--    kaldir.sql:37-72, 31 mevcut `when` dalı ve sırası AYNEN korunur. TEK
--    fark: `attendance.alerts`'ten hemen sonraki `analytics.view` dalı
--    EKLENİR (32 dal olur).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role in ('owner','admin') -- G55 KARAR-019: KVKK yönetimi (rıza/hukuki metin/saklama) admin'e açıldı
    when 'org.audit'            then p_role = 'owner'            -- G55 KARAR-022: denetim izi (get_audit_entries + kısıtlı fatura/tahsilat) YALNIZ owner — denetlenen kişi kendi izini okumamalı
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin','accounting')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'assistant.use'        then p_role in ('owner','admin')
    when 'messages.center'      then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin','teacher')
    when 'documents.manage'     then p_role in ('owner','admin','teacher')
    when 'absence.resolve'      then p_role in ('owner','admin','teacher')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin','accounting')
    when 'reminders.use'        then p_role in ('owner','admin','accounting')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin','teacher')
    when 'children.finance'     then p_role in ('owner','admin','accounting')
    when 'locations.manage'     then p_role in ('owner','admin')
    when 'bulletin.write'       then p_role in ('owner','admin','teacher')
    when 'attendance.alerts'    then p_role in ('owner','admin')
    when 'analytics.view'       then p_role in ('owner','admin') -- G87: /reports/analytics + Duyurular Analitik sekmesi
    else false
  end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. announcement_reads (spec K8) — bulletin_reads ikizi, ama G40 KAPALI
--    grant modeliyle: RLS AÇIK, permissive policy YOK, grant YOK; okuma/
--    yazma yalnız DEFINER RPC. `location_id` kolonu YOK (bulletin_reads'ten
--    farkı — duyuru lokasyon süzgeci announcements.location_id üzerinden
--    zaten var, ayrı kolon gerekmiyor).
-- ════════════════════════════════════════════════════════════════════

create table public.announcement_reads (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references announcements(id) on delete cascade,
  guardian_user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  unique (announcement_id, guardian_user_id)
);
create index on announcement_reads (organization_id, announcement_id);

alter table announcement_reads enable row level security;

-- ⚠ G25 ZORUNLULUĞU (66_mfa_aal_politika.sql kör-tarama assert 11) — HER
-- RLS-açık tabloda bu RESTRICTIVE policy zorunlu. `authenticated`'in bu
-- tabloda zaten HİÇBİR permissive policy'si/grant'i YOK — bu satır ek
-- erişim AÇMAZ (purge_queue/trial_notifications gibi tamamen kapalı
-- tablolarla aynı desen).
create policy mfa_aal2_kapisi on public.announcement_reads
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar). Bu tabloya yalnız DEFINER RPC (auth.uid() = velinin kendisi, aktif
-- destek oturumu YOKSA bekçi ilk satırda döner) ya da superuser fikstürü
-- yazar; destek oturumundaki bir platform admin bu tabloya asla YAZMAZ
-- (kara liste dışı ama pratikte hiç kullanılmaz — emsal AYNEN
-- 20260922100000_g72_deneme_bitis_epostasi.sql:62-67).
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.announcement_reads
  for each statement execute function public.destek_yazma_bekci();

-- ════════════════════════════════════════════════════════════════════
-- 3. mark_announcements_read(p_organization_id, p_ids) returns int —
--    yalnız parent; görünürlük = `announcements_select` RLS politikasının
--    parent kolunun İSTEMCİ tarafında uygulanan audience/class_ids
--    kesişimiyle AYNI (spec K8 BAĞLAYICI tanım — canlı RLS politikası
--    yalnız `published_at is not null` içerir, kesişimi içermez; kanıt
--    20260812110000_g20_lokasyon_rls.sql:447-455). `staff` audience'ı
--    hiçbir zaman veliye görünmez (üçüncü dal yok → exists false kalır).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mark_announcements_read(p_organization_id uuid, p_ids uuid[])
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n int;
begin
  if coalesce(public.current_role(p_organization_id), '') <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  if p_ids is null or array_length(p_ids, 1) is null or array_length(p_ids, 1) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into announcement_reads (organization_id, announcement_id, guardian_user_id)
  select p_organization_id, a.id, auth.uid()
  from announcements a
  where a.id = any(p_ids)
    and a.organization_id = p_organization_id
    and a.published_at is not null
    and a.deleted_at is null
    and (a.audience = 'all'
         or (a.audience = 'classes' and exists (
               select 1 from children c
               join child_guardians cg on cg.child_id = c.id
               join guardians g on g.id = cg.guardian_id
               where g.user_id = auth.uid()
                 and c.organization_id = p_organization_id
                 and c.deleted_at is null
                 and c.status = 'active'
                 and c.class_id = any(a.class_ids)
             )))
  on conflict (announcement_id, guardian_user_id) do nothing;

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.mark_announcements_read(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.mark_announcements_read(uuid, uuid[]) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. Ortak kapı sırası (analytics_attendance/analytics_children/Dalga B'nin
--    analytics_communication/analytics_cards/analytics_announcements ile
--    BİREBİR aynı, plan "Arayüzler" bölümü): p_org null → gecersiz_girdi ·
--    role_can(…,'analytics.view') değilse → yetkisiz · p_to < p_from ya da
--    aralık > 400 gün → gecersiz_girdi · p_location_id verildiyse current_
--    location_ids(p_org) dışındaysa → gecersiz_girdi · önceki aralık
--    v_gun := p_to - p_from + 1; v_o_from := p_from - v_gun; v_o_to :=
--    p_from - 1.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- 4a. analytics_attendance — spec §2.1-4 (K5). Devamsızlık kaydı silinmiş
--     (deleted_at dolu) çocuğu HİÇBİR blokta SAYMAZ (children join filtresi).
--     Kampüs süzgeci attendance.location_id (+ absence_notices.location_id
--     mazeret bloğunda).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.analytics_attendance(p_org uuid, p_from date, p_to date, p_location_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_gun int;
  v_o_from date;
  v_o_to date;
  v_oran numeric(5,2);
  v_onceki_oran numeric(5,2);
  v_isaretli_gun int;
  v_okul_gunu int;
  v_seri jsonb;
  v_siniflar jsonb;
  v_devamsizlar jsonb;
  v_mazeret jsonb;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'analytics.view') then
    raise exception 'yetkisiz';
  end if;
  if p_to < p_from or (p_to - p_from) > 400 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_location_id is not null and not exists (
       select 1 from public.current_location_ids(p_org) l where l = p_location_id) then
    raise exception 'gecersiz_girdi';
  end if;

  v_gun := p_to - p_from + 1;
  v_o_from := p_from - v_gun;
  v_o_to := p_from - 1;

  -- ozet.oran + ozet.isaretli_gun (mevcut aralık).
  select round((count(*) filter (where a.status in ('present','late')))::numeric * 100
                / nullif(count(*), 0), 2)::numeric(5,2),
         count(distinct a.date)
    into v_oran, v_isaretli_gun
    from attendance a
    join children c on c.id = a.child_id and c.deleted_at is null
   where a.organization_id = p_org
     and a.date between p_from and p_to
     and (p_location_id is null or a.location_id = p_location_id);

  -- ozet.okul_gunu = aralıktaki hafta içi gün sayısı. generate_series'in
  -- `date` overload'ı YOK (repo kalıbı: `::timestamp` cast — 20260806180000_
  -- gider_sema.sql:402 emsali AYNEN).
  select count(*) into v_okul_gunu
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
   where extract(isodow from d) <= 5;

  -- ozet.onceki_oran (önceki aralık — aynı uzunluk, hemen önce).
  select round((count(*) filter (where a.status in ('present','late')))::numeric * 100
                / nullif(count(*), 0), 2)::numeric(5,2)
    into v_onceki_oran
    from attendance a
    join children c on c.id = a.child_id and c.deleted_at is null
   where a.organization_id = p_org
     and a.date between v_o_from and v_o_to
     and (p_location_id is null or a.location_id = p_location_id);

  -- seri: gün bazında (gün artan).
  select coalesce(jsonb_agg(jsonb_build_object(
           'gun', to_char(x.gun, 'YYYY-MM-DD'),
           'present', x.present, 'late', x.late, 'excused', x.excused, 'absent', x.absent,
           'oran', round((x.present + x.late)::numeric * 100
                          / nullif(x.present + x.late + x.excused + x.absent, 0), 2)::numeric(5,2)
         ) order by x.gun), '[]'::jsonb)
    into v_seri
    from (
      select a.date as gun,
             count(*) filter (where a.status = 'present') as present,
             count(*) filter (where a.status = 'late') as late,
             count(*) filter (where a.status = 'excused') as excused,
             count(*) filter (where a.status = 'absent') as absent
        from attendance a
        join children c on c.id = a.child_id and c.deleted_at is null
       where a.organization_id = p_org
         and a.date between p_from and p_to
         and (p_location_id is null or a.location_id = p_location_id)
       group by a.date
    ) x;

  -- siniflar: yalnız aralıkta kaydı olan sınıflar.
  select coalesce(jsonb_agg(jsonb_build_object(
           'class_id', x.class_id, 'name', x.name, 'oran', x.oran, 'kayit', x.kayit
         ) order by x.name), '[]'::jsonb)
    into v_siniflar
    from (
      select cl.id as class_id, cl.name,
             round((count(*) filter (where a.status in ('present','late')))::numeric * 100
                   / nullif(count(*), 0), 2)::numeric(5,2) as oran,
             count(*) as kayit
        from attendance a
        join children c on c.id = a.child_id and c.deleted_at is null
        join classes cl on cl.id = a.class_id
       where a.organization_id = p_org
         and a.date between p_from and p_to
         and (p_location_id is null or a.location_id = p_location_id)
       group by cl.id, cl.name
    ) x;

  -- devamsizlar: en çok 10, absent azalan.
  select coalesce(jsonb_agg(jsonb_build_object(
           'child_id', x.child_id, 'ad', x.ad, 'absent', x.absent, 'excused', x.excused
         ) order by x.absent desc), '[]'::jsonb)
    into v_devamsizlar
    from (
      select c.id as child_id, (c.first_name || ' ' || c.last_name) as ad,
             count(*) filter (where a.status = 'absent') as absent,
             count(*) filter (where a.status = 'excused') as excused
        from attendance a
        join children c on c.id = a.child_id and c.deleted_at is null
       where a.organization_id = p_org
         and a.date between p_from and p_to
         and (p_location_id is null or a.location_id = p_location_id)
       group by c.id, c.first_name, c.last_name
       order by count(*) filter (where a.status = 'absent') desc
       limit 10
    ) x;

  -- mazeret: absence_notices, aralıkla kesişen.
  select jsonb_build_object(
           'pending', count(*) filter (where an.status = 'pending'),
           'approved', count(*) filter (where an.status = 'approved'),
           'rejected', count(*) filter (where an.status = 'rejected'))
    into v_mazeret
    from absence_notices an
   where an.organization_id = p_org
     and an.date_from <= p_to and an.date_to >= p_from
     and (p_location_id is null or an.location_id = p_location_id);

  return jsonb_build_object(
    'ozet', jsonb_build_object(
      'oran', v_oran, 'onceki_oran', v_onceki_oran,
      'isaretli_gun', coalesce(v_isaretli_gun, 0), 'okul_gunu', coalesce(v_okul_gunu, 0)),
    'seri', v_seri,
    'siniflar', v_siniflar,
    'devamsizlar', v_devamsizlar,
    'mazeret', v_mazeret
  );
end;
$$;

revoke all on function public.analytics_attendance(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.analytics_attendance(uuid, date, date, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4b. analytics_children — spec §2.1-5 (K6). `durum`/`yas_grubu`/`kampus`/
--     `doluluk` ANLIK (aralıktan bağımsız); `children.deleted_at is null`
--     her yerde. Kampüs süzgeci children.location_id (doluluk için
--     classes.location_id — bir sınıf tek kampüste olur).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.analytics_children(p_org uuid, p_from date, p_to date, p_location_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_gun int;
  v_o_from date;
  v_o_to date;
  v_aktif int;
  v_yeni_kayit int;
  v_onceki_yeni_kayit int;
  v_seri jsonb;
  v_durum jsonb;
  v_yas_grubu jsonb;
  v_kampus jsonb;
  v_doluluk jsonb;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'analytics.view') then
    raise exception 'yetkisiz';
  end if;
  if p_to < p_from or (p_to - p_from) > 400 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_location_id is not null and not exists (
       select 1 from public.current_location_ids(p_org) l where l = p_location_id) then
    raise exception 'gecersiz_girdi';
  end if;

  v_gun := p_to - p_from + 1;
  v_o_from := p_from - v_gun;
  v_o_to := p_from - 1;

  select count(*) into v_aktif
    from children c
   where c.organization_id = p_org and c.deleted_at is null and c.status = 'active'
     and (p_location_id is null or c.location_id = p_location_id);

  select count(*) into v_yeni_kayit
    from children c
   where c.organization_id = p_org and c.deleted_at is null
     and c.enrollment_date between p_from and p_to
     and (p_location_id is null or c.location_id = p_location_id);

  select count(*) into v_onceki_yeni_kayit
    from children c
   where c.organization_id = p_org and c.deleted_at is null
     and c.enrollment_date between v_o_from and v_o_to
     and (p_location_id is null or c.location_id = p_location_id);

  select coalesce(jsonb_agg(jsonb_build_object('ay', x.ay, 'sayi', x.sayi) order by x.ay), '[]'::jsonb)
    into v_seri
    from (
      select to_char(date_trunc('month', c.enrollment_date), 'YYYY-MM') as ay, count(*) as sayi
        from children c
       where c.organization_id = p_org and c.deleted_at is null
         and c.enrollment_date between p_from and p_to
         and (p_location_id is null or c.location_id = p_location_id)
       group by date_trunc('month', c.enrollment_date)
    ) x;

  select jsonb_build_object(
           'active', count(*) filter (where c.status = 'active'),
           'on_leave', count(*) filter (where c.status = 'on_leave'),
           'graduated', count(*) filter (where c.status = 'graduated'),
           'left', count(*) filter (where c.status = 'left'))
    into v_durum
    from children c
   where c.organization_id = p_org and c.deleted_at is null
     and (p_location_id is null or c.location_id = p_location_id);

  select coalesce(jsonb_agg(jsonb_build_object('age_group', x.age_group, 'sayi', x.sayi) order by x.age_group), '[]'::jsonb)
    into v_yas_grubu
    from (
      select coalesce(case when c.class_id is null then 'sinifsiz' else cl.age_group end, 'sinifsiz') as age_group,
             count(*) as sayi
        from children c
        left join classes cl on cl.id = c.class_id
       where c.organization_id = p_org and c.deleted_at is null
         and (p_location_id is null or c.location_id = p_location_id)
       group by coalesce(case when c.class_id is null then 'sinifsiz' else cl.age_group end, 'sinifsiz')
    ) x;

  select coalesce(jsonb_agg(jsonb_build_object('location_id', x.location_id, 'ad', x.ad, 'sayi', x.sayi) order by x.ad), '[]'::jsonb)
    into v_kampus
    from (
      select l.id as location_id, l.name as ad, count(*) as sayi
        from children c
        join locations l on l.id = c.location_id
       where c.organization_id = p_org and c.deleted_at is null
         and (p_location_id is null or c.location_id = p_location_id)
       group by l.id, l.name
    ) x;

  -- doluluk: kapasite vs mevcut aktif çocuk (class_id null çocuklar dışında).
  select coalesce(jsonb_agg(jsonb_build_object(
           'class_id', x.class_id, 'name', x.name, 'capacity', x.capacity, 'mevcut', x.mevcut
         ) order by x.name), '[]'::jsonb)
    into v_doluluk
    from (
      select cl.id as class_id, cl.name, cl.capacity,
             count(c.id) filter (where c.status = 'active' and c.deleted_at is null) as mevcut
        from classes cl
        left join children c on c.class_id = cl.id
       where cl.organization_id = p_org and cl.deleted_at is null
         and (p_location_id is null or cl.location_id = p_location_id)
       group by cl.id, cl.name, cl.capacity
    ) x;

  return jsonb_build_object(
    'ozet', jsonb_build_object(
      'aktif', v_aktif, 'yeni_kayit', v_yeni_kayit, 'onceki_yeni_kayit', v_onceki_yeni_kayit),
    'yeni_kayit_seri', v_seri,
    'durum', v_durum,
    'yas_grubu', v_yas_grubu,
    'kampus', v_kampus,
    'doluluk', v_doluluk
  );
end;
$$;

revoke all on function public.analytics_children(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.analytics_children(uuid, date, date, uuid) to authenticated;
