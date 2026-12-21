-- 20261211100000_y5_kampus_hesap_eslemesi.sql — Y5-4: kampüs–hesap eşlemesi kalkar
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — bu migration'ın tersine sırayla: kolon → tablo → işlev → görünümler → çözücüler →
-- tetikleyici işlevi → tetikleyici. Kesin önceki metin için HEAD 8983ea16 üzerinde `db reset` sonrası
-- pg_get_functiondef / pg_get_viewdef / pg_policies / pg_constraint / pg_indexes esastır.
-- NOT: tablo ve kolon geri eklenir ama İÇERİKLERİ geri gelmez (yerelde veri göçü yok, K-YW-2); geri alınan şemada
-- user_locations boştur, locations.manager_id her satırda boştur.
--
-- 1) Kolon:
--   alter table public.locations add column manager_id uuid references public.profiles(id) on delete set null;
--   (önceki tanım 20260811100000_g20_lokasyon_temel.sql içindeki locations tablo tanımında)
--
-- 2) Tablo, 3 politika, kısıtlar, dizinler ve haklar — birebir metin 20260811100000_g20_lokasyon_temel.sql
--    içindeki "user_locations tablosu" bölümünde (create table, üç create index, enable row level security,
--    user_locations_select / user_locations_insert / user_locations_delete politikaları); tablo hakları
--    HEAD 8983ea16 katalogundaki haliyle (G40 hak paritesi sonrası; authenticated: select, insert, delete).
--
-- 3) İşlev: user_can_access_location(uuid, uuid, uuid) — gövde 20260812150000_g20_lokasyon_nakil.sql;
--    yürütme hakkı HEAD 8983ea16 katalogundaki haliyle (G40 hak paritesi sonrası; authenticated).
--
-- 4) Görünümler (önceki staff_count alt sorgusu üyelik sayar):
--    v_dashboard_stats             → 20260808180000_muhasebe_davet.sql (owner / admin / teacher / accounting
--                                     etkin üyelik sayısı)
--    v_dashboard_stats_by_location → 20260812170000_g20_kampus_kirilim.sql (owner her kampüste; admin / teacher /
--                                     accounting user_locations ataması olan kampüste)
--    Her ikisi `create or replace view … with (security_invoker = true)` ile; haklar değişmez.
--
-- 5) Çözücüler (önceki gövde: owner → bütün kampüsler `union` admin / teacher / accounting → user_locations):
--    current_location_ids(uuid)            → 20260811100000_g20_lokasyon_temel.sql
--    g41_actor_location_ids(uuid, uuid)    → 20260829150000_g41_kilit_rpc.sql
--
-- 6) Tetikleyici ve işlevi: assign_default_location() + org_member_default_location (after insert on
--    organization_members) → 20260811100000_g20_lokasyon_temel.sql; işlev hakları HEAD 8983ea16 katalogundaki
--    haliyle (G40 hak paritesi sonrası).
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
--
-- Amaç: yerel tek yöneticili uygulamada bir kullanıcı HESABINI bir kampüse bağlayan nesne kalmaz (K-Y5-4 (a)).
-- Kurucu (owner) ve yönetici (admin) okulun BÜTÜN kampüslerini görür; öbür roller boş küme alır.
--   (1) F4 — org_member_default_location tetikleyicisi ve assign_default_location() düşer.
--   (2) F2 — current_location_ids ve g41_actor_location_ids tek dala iner: rol owner ya da admin ise okulun bütün
--       kampüsleri; union dalı (user_locations) çıkar. Pasif kampüs süzgeci eklenmez (önceden de yoktu).
--   (3) F3 — v_dashboard_stats ve v_dashboard_stats_by_location: yalnız staff_count alt sorgusu değişir; artık
--       etkin PERSONEL KAYDI sayar (staff_members.active; kampüs kırılımında personelin kampüsü) — K-Y5-13 (a).
--       Öbür kolonlar, sıra ve tipler birebir aynı; security_invoker = true yeniden yazılır (create or replace view
--       seçenek verilmezse mevcut seçeneği siler).
--   (4) F4 — user_can_access_location(uuid, uuid, uuid) düşer (yaşayan çağıranı yok).
--   (5) F4 — user_locations düşer (3 politika, kısıtlar ve dizinler tabloyla birlikte).
--   (6) F4 — locations.manager_id düşer (locations_manager_id_fkey kolonla birlikte düşer).
-- DEĞİŞMEYENLER (F9): çözücüleri çağıran işlev ve politikalar · lottery_draw / lottery_set_stage gövdeleri ·
-- g41_actor_role · get_org_health_consent_status · save_daily_bulletin (bayat yorum Y5-7'de) ·
-- organization_members rol kısıtı.
-- Kaynak: docs/superpowers/plans/y5-kartlar/y5-4-kampus-hesap-eslemesi.md (P1; lider kararları F2 … F4).
--
-- YÖNTEM: iki çözücünün gövdesi ve iki görünümün tanımı koşu başındaki yerel katalogdan (pg_get_functiondef,
-- pg_get_viewdef; taban HEAD 8983ea16) alındı; yalnız yukarıda sayılan kısımlar değişti. İşlevlerde imza, dönüş
-- tipi, dil, oynaklık, SECURITY DEFINER, search_path, sahiplik ve ACL değişmez (create or replace mevcut ACL'yi
-- korur); görünümlerde haklar korunur. Hak verme / hak alma deyimi YAZILMAZ. Yeni işlev, tablo ya da kolon yoktur
-- (G40 üçlüsü gerekmez). Zincirleme silme yazılmaz: beklenmeyen bir bağlılık varsa migration durur.

-- ─── (1) Tetikleyici ve işlevi ──────────────────────────────────────────────────────────────────────────────────
drop trigger org_member_default_location on public.organization_members;
drop function public.assign_default_location();

-- ─── (2) Kampüs çözücüleri ──────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.current_location_ids(p_org uuid)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select l.id
  from locations l
  where l.organization_id = p_org
    and coalesce(public.current_role(p_org), '') in ('owner', 'admin');
$function$;

CREATE OR REPLACE FUNCTION public.g41_actor_location_ids(p_org uuid, p_actor_id uuid)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select l.id
  from locations l
  where l.organization_id = p_org
    and coalesce(public.g41_actor_role(p_org, p_actor_id), '') in ('owner', 'admin');
$function$;

-- ─── (3) Pano görünümleri (yalnız staff_count) ──────────────────────────────────────────────────────────────────
create or replace view public.v_dashboard_stats_by_location with (security_invoker = true) as
 WITH bugun AS (
         SELECT (now() AT TIME ZONE 'Europe/Istanbul'::text)::date AS d
        )
 SELECT organization_id,
    id AS location_id,
    ( SELECT count(*) AS count
           FROM children c
          WHERE c.location_id = l.id AND c.deleted_at IS NULL AND c.status = 'active'::text) AS active_children,
    ( SELECT count(*) AS count
           FROM classes cl
          WHERE cl.location_id = l.id AND cl.deleted_at IS NULL) AS class_count,
    ( SELECT count(*) AS count
           FROM staff_members s
          WHERE s.location_id = l.id AND s.organization_id = l.organization_id AND s.active) AS staff_count,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.location_id = l.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'present'::text) AS today_present,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.location_id = l.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'absent'::text) AS today_absent,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.location_id = l.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'late'::text) AS today_late,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.location_id = l.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'excused'::text) AS today_excused,
    ( SELECT count(*) AS count
           FROM daily_reports r
          WHERE r.location_id = l.id AND r.date = (( SELECT bugun.d
                   FROM bugun))) AS today_reports,
    ( SELECT count(*) AS count
           FROM classes cl
          WHERE cl.location_id = l.id AND cl.deleted_at IS NULL AND (EXISTS ( SELECT 1
                   FROM children c2
                  WHERE c2.class_id = cl.id AND c2.deleted_at IS NULL AND c2.status = 'active'::text)) AND NOT (EXISTS ( SELECT 1
                   FROM daily_reports r2
                     JOIN children c3 ON c3.id = r2.child_id
                  WHERE c3.class_id = cl.id AND r2.date = (( SELECT bugun.d
                           FROM bugun)) AND c3.deleted_at IS NULL AND c3.status = 'active'::text))) AS classes_without_report_today,
    ( SELECT count(*) AS count
           FROM invoices i
          WHERE i.location_id = l.id AND i.status = 'overdue'::text AND i.deleted_at IS NULL) AS overdue_invoices,
    ( SELECT COALESCE(sum(p.amount), 0::numeric)::numeric(12,2) AS "coalesce"
           FROM payments p
          WHERE p.location_id = l.id AND p.paid_at >= date_trunc('month'::text, (( SELECT bugun.d
                   FROM bugun))::timestamp with time zone) AND p.paid_at < (date_trunc('month'::text, (( SELECT bugun.d
                   FROM bugun))::timestamp with time zone) + '1 mon'::interval)) AS month_collected
   FROM locations l;

create or replace view public.v_dashboard_stats with (security_invoker = true) as
 WITH bugun AS (
         SELECT (now() AT TIME ZONE 'Europe/Istanbul'::text)::date AS d
        )
 SELECT id AS organization_id,
    ( SELECT count(*) AS count
           FROM children c
          WHERE c.organization_id = o.id AND c.deleted_at IS NULL AND c.status = 'active'::text) AS active_children,
    ( SELECT count(*) AS count
           FROM classes cl
          WHERE cl.organization_id = o.id AND cl.deleted_at IS NULL) AS class_count,
    ( SELECT count(*) AS count
           FROM staff_members s
          WHERE s.organization_id = o.id AND s.active) AS staff_count,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.organization_id = o.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'present'::text) AS today_present,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.organization_id = o.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'absent'::text) AS today_absent,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.organization_id = o.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'late'::text) AS today_late,
    ( SELECT count(*) AS count
           FROM attendance a
          WHERE a.organization_id = o.id AND a.date = (( SELECT bugun.d
                   FROM bugun)) AND a.status = 'excused'::text) AS today_excused,
    ( SELECT count(*) AS count
           FROM daily_reports r
          WHERE r.organization_id = o.id AND r.date = (( SELECT bugun.d
                   FROM bugun))) AS today_reports,
    ( SELECT count(*) AS count
           FROM classes cl
          WHERE cl.organization_id = o.id AND cl.deleted_at IS NULL AND (EXISTS ( SELECT 1
                   FROM children c2
                  WHERE c2.class_id = cl.id AND c2.deleted_at IS NULL AND c2.status = 'active'::text)) AND NOT (EXISTS ( SELECT 1
                   FROM daily_reports r2
                     JOIN children c3 ON c3.id = r2.child_id
                  WHERE c3.class_id = cl.id AND r2.date = (( SELECT bugun.d
                           FROM bugun)) AND c3.deleted_at IS NULL AND c3.status = 'active'::text))) AS classes_without_report_today,
    ( SELECT count(*) AS count
           FROM invoices i
          WHERE i.organization_id = o.id AND i.status = 'overdue'::text AND i.deleted_at IS NULL) AS overdue_invoices,
    ( SELECT COALESCE(sum(p.amount), 0::numeric)::numeric(12,2) AS "coalesce"
           FROM payments p
          WHERE p.organization_id = o.id AND p.paid_at >= date_trunc('month'::text, (( SELECT bugun.d
                   FROM bugun))::timestamp with time zone) AND p.paid_at < (date_trunc('month'::text, (( SELECT bugun.d
                   FROM bugun))::timestamp with time zone) + '1 mon'::interval)) AS month_collected
   FROM organizations o;

-- ─── (4) Yaşayan çağıranı olmayan erişim işlevi ─────────────────────────────────────────────────────────────────
drop function public.user_can_access_location(uuid, uuid, uuid);

-- ─── (5) Kampüs–hesap eşleme tablosu (politikalar, kısıtlar ve dizinler tabloyla düşer) ─────────────────────────
drop table public.user_locations;

-- ─── (6) Kampüs sorumlusu kolonu (locations_manager_id_fkey kolonla düşer) ──────────────────────────────────────
alter table public.locations drop column manager_id;
