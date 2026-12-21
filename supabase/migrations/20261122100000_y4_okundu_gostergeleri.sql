-- 20261122100000_y4_okundu_gostergeleri.sql — Y4-5a: yöneticinin okundu göstergeleri kalkar, zil sayacından
-- `dekont` anahtarı düşer
--
-- Amaç: yerel Windows geçişinde (tasarım §5 "okundu izleri kalkar"; K-Y4-1, K-Y4-2) yöneticinin gördüğü okunma
-- analitiği kalkar ve Y4-4'te sökülen dekont onay kuyruğunun zil sayacındaki son izi temizlenir:
--   (1) analytics_announcements DÜŞER — tek tüketicisi Duyurular › Analitik sekmesiydi (aynı koşuda istemciden
--       sökülür).
--   (2) analytics_communication DÜŞER — tek tüketicisi Raporlar › Analitik "İletişim" bloğuydu (aynı koşuda
--       istemciden sökülür).
--   (3) get_pending_counts — yalnız `dekont` sayacı çıkar: v_dekont değişkeni, yönetici ve muhasebe dalındaki iki
--       payment_receipts sayımı ve iki `'dekont'` anahtarı. Muhasebe dalı artık {"geciken_fatura": n} döner.
--       Öğretmen ve veli dalları (veli dalının bulletin_reads okuması dahil) AYNEN kalır.
-- bulletin_reads, announcement_reads, mark_bulletin_read, mark_announcements_read ve bulletin_unread_summary bu
-- koşuda DEĞİŞMEZ: veli portalı onları hâlâ çağırır; veli portalıyla birlikte Y4-10'da kalkarlar.
-- Kaynak: docs/superpowers/plans/y4-kartlar/y4-5a-okundu-gostergeleri.md (P1; lider kararı F6, "Paketler arası
-- arayüz").
--
-- YÖNTEM: get_pending_counts gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef) alındı; yalnız `dekont`
-- satırları çıkarıldı, başka hiçbir satır değişmedi. İmza, dönüş tipi, STABLE, SECURITY DEFINER, search_path,
-- sahiplik ve ACL değişmez (create or replace mevcut ACL'yi korur; grant / revoke YAZILMAZ). Yeni işlev, tablo,
-- politika, tetikleyici ya da indeks yoktur. Düşen iki işlevi başka hiçbir işlev, görünüm ya da politika çağırmaz
-- (katalog son-gövde taraması 0).
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — üç işlevin bu migration'dan önceki katalog gövdesi (birebir) yorum işaretleri kaldırılıp
-- çalıştırılır (her gövdenin sonuna `;` eklenir). analytics_announcements ve analytics_communication yeniden
-- doğduğu için G40 kuralı gereği ACL'leri de yeniden kurulur (önceki katalog ACL'si, ikisi için de:
-- {postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}):
--   revoke all on function public.analytics_announcements(uuid, date, date, uuid) from public, anon, authenticated;
--   grant execute on function public.analytics_announcements(uuid, date, date, uuid) to authenticated;
--   revoke all on function public.analytics_communication(uuid, date, date, uuid) from public, anon, authenticated;
--   grant execute on function public.analytics_communication(uuid, date, date, uuid) to authenticated;
-- get_pending_counts'in ACL'si create or replace ile korunur.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
--
-- ── analytics_announcements (önceki katalog gövdesi) ──
-- CREATE OR REPLACE FUNCTION public.analytics_announcements(p_org uuid, p_from date, p_to date, p_location_id uuid DEFAULT NULL::uuid)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_gun int;
--   v_o_from date;
--   v_o_to date;
--   v_duyurular jsonb;
--   v_aylik jsonb;
-- begin
--   if p_org is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   if not public.role_can(coalesce(public.current_role(p_org), ''), 'analytics.view') then
--     raise exception 'yetkisiz';
--   end if;
--
--   if p_to < p_from or (p_to - p_from) > 400 then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   if p_location_id is not null and not exists (
--     select 1 from public.current_location_ids(p_org) l where l = p_location_id
--   ) then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   v_gun := p_to - p_from + 1;
--   v_o_from := p_from - v_gun;
--   v_o_to := p_from - 1;
--
--   -- Duyuru listesi: yayın tarihine göre AZALAN (yeni→eski), en çok 200
--   -- satır. Hedef K8 kuralıyla; `staff` hedefsizdir (oran = null).
--   select coalesce(
--     jsonb_agg(
--       jsonb_build_object(
--         'id', t.id,
--         'title', t.title,
--         'published_at', to_char(t.published_at_local, 'YYYY-MM-DD'),
--         'audience', t.audience,
--         'hedef', t.hedef,
--         'okuyan', t.okuyan,
--         'oran', round(t.okuyan::numeric * 100 / nullif(t.hedef, 0), 2)::numeric(5,2)
--       )
--       order by t.published_at desc
--     ),
--     '[]'::jsonb
--   )
--   into v_duyurular
--   from (
--     select
--       a.id,
--       a.title,
--       a.published_at,
--       (timezone('Europe/Istanbul', a.published_at))::date as published_at_local,
--       a.audience,
--       case
--         when a.audience = 'all' then (
--           select count(distinct g.user_id)
--           from public.children c
--           join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--           join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--           where c.organization_id = p_org
--             and c.status = 'active'
--             and c.deleted_at is null
--             and g.user_id is not null
--             and g.deleted_at is null
--         )
--         when a.audience = 'classes' then (
--           select count(distinct g.user_id)
--           from public.children c
--           join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--           join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--           where c.organization_id = p_org
--             and c.class_id = any(a.class_ids)
--             and c.status = 'active'
--             and c.deleted_at is null
--             and g.user_id is not null
--             and g.deleted_at is null
--         )
--         else 0
--       end as hedef,
--       (
--         select count(*) from public.announcement_reads ar
--         where ar.announcement_id = a.id and ar.organization_id = p_org
--       ) as okuyan
--     from public.announcements a
--     where a.organization_id = p_org
--       and a.published_at is not null
--       and (timezone('Europe/Istanbul', a.published_at))::date between p_from and p_to
--       and a.deleted_at is null
--       and (p_location_id is null or a.location_id = p_location_id)
--     order by a.published_at desc
--     limit 200
--   ) t;
--
--   -- Aylık kırılım: audience başına yayın sayısı (ay artan).
--   select coalesce(
--     jsonb_agg(
--       jsonb_build_object('ay', s.ay, 'all', s.all_sayi, 'classes', s.classes_sayi, 'staff', s.staff_sayi)
--       order by s.ay
--     ),
--     '[]'::jsonb
--   )
--   into v_aylik
--   from (
--     select
--       to_char(date_trunc('month', timezone('Europe/Istanbul', a.published_at)), 'YYYY-MM') as ay,
--       count(*) filter (where a.audience = 'all') as all_sayi,
--       count(*) filter (where a.audience = 'classes') as classes_sayi,
--       count(*) filter (where a.audience = 'staff') as staff_sayi
--     from public.announcements a
--     where a.organization_id = p_org
--       and a.published_at is not null
--       and (timezone('Europe/Istanbul', a.published_at))::date between p_from and p_to
--       and a.deleted_at is null
--       and (p_location_id is null or a.location_id = p_location_id)
--     group by 1
--   ) s;
--
--   return jsonb_build_object('duyurular', v_duyurular, 'aylik', v_aylik);
-- end;
-- $function$
--
-- ── analytics_communication (önceki katalog gövdesi) ──
-- CREATE OR REPLACE FUNCTION public.analytics_communication(p_org uuid, p_from date, p_to date, p_location_id uuid DEFAULT NULL::uuid)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_gun int;
--   v_o_from date;
--   v_o_to date;
--   v_aktif_cocuk int;
--   v_hafta_ici int;
--   v_o_hafta_ici int;
--   v_beklenen int;
--   v_o_beklenen int;
--   v_yazilan int;
--   v_o_yazilan int;
--   v_bulten_hedef int;
--   v_bulten_okunma int;
--   v_bulten_yayinlanan int;
--   v_o_bulten_hedef int;
--   v_o_bulten_okunma int;
--   v_duyuru_yayin int;
--   v_duyuru_hedef int;
--   v_duyuru_okuyan int;
--   v_o_duyuru_hedef int;
--   v_o_duyuru_okuyan int;
--   v_mesaj_seri jsonb;
-- begin
--   if p_org is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   if not public.role_can(coalesce(public.current_role(p_org), ''), 'analytics.view') then
--     raise exception 'yetkisiz';
--   end if;
--
--   if p_to < p_from or (p_to - p_from) > 400 then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   if p_location_id is not null and not exists (
--     select 1 from public.current_location_ids(p_org) l where l = p_location_id
--   ) then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   v_gun := p_to - p_from + 1;
--   v_o_from := p_from - v_gun;
--   v_o_to := p_from - 1;
--
--   -- Aktif çocuk sayısı ANLIK (K6 ilkesiyle aynı — durum geçmişi tutulmuyor,
--   -- hem cari hem önceki dönem "beklenen" hesabı AYNI anlık sayıyı kullanır).
--   select count(*) into v_aktif_cocuk
--   from public.children c
--   where c.organization_id = p_org
--     and c.status = 'active'
--     and c.deleted_at is null
--     and (p_location_id is null or c.location_id = p_location_id);
--
--   select count(*) into v_hafta_ici
--   from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
--   where extract(isodow from d) <= 5;
--
--   select count(*) into v_o_hafta_ici
--   from generate_series(v_o_from::timestamp, v_o_to::timestamp, interval '1 day') d
--   where extract(isodow from d) <= 5;
--
--   v_beklenen := v_aktif_cocuk * v_hafta_ici;
--   v_o_beklenen := v_aktif_cocuk * v_o_hafta_ici;
--
--   select count(*) into v_yazilan
--   from public.daily_reports r
--   where r.organization_id = p_org
--     and r.published_at is not null
--     and r.date between p_from and p_to
--     and (p_location_id is null or r.location_id = p_location_id);
--
--   select count(*) into v_o_yazilan
--   from public.daily_reports r
--   where r.organization_id = p_org
--     and r.published_at is not null
--     and r.date between v_o_from and v_o_to
--     and (p_location_id is null or r.location_id = p_location_id);
--
--   -- Bülten hedef/okunma — her yayımlanmış bülten için sınıfının AKTİF
--   -- çocuklarının PORTAL HESAPLI velileri (distinct, bülten başına toplanır).
--   select coalesce(sum(t.hedef), 0), coalesce(sum(t.okunma), 0), coalesce(count(*), 0)
--   into v_bulten_hedef, v_bulten_okunma, v_bulten_yayinlanan
--   from (
--     select
--       b.id,
--       (
--         select count(distinct g.user_id)
--         from public.children c
--         join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--         join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--         where c.organization_id = p_org
--           and c.class_id = b.class_id
--           and c.status = 'active'
--           and c.deleted_at is null
--           and g.user_id is not null
--           and g.deleted_at is null
--       ) as hedef,
--       (
--         select count(*) from public.bulletin_reads br
--         where br.bulletin_id = b.id and br.organization_id = p_org
--       ) as okunma
--     from public.daily_bulletins b
--     where b.organization_id = p_org
--       and b.status = 'published'
--       and b.bulletin_date between p_from and p_to
--       and (p_location_id is null or b.location_id = p_location_id)
--   ) t;
--
--   select coalesce(sum(t.hedef), 0), coalesce(sum(t.okunma), 0)
--   into v_o_bulten_hedef, v_o_bulten_okunma
--   from (
--     select
--       b.id,
--       (
--         select count(distinct g.user_id)
--         from public.children c
--         join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--         join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--         where c.organization_id = p_org
--           and c.class_id = b.class_id
--           and c.status = 'active'
--           and c.deleted_at is null
--           and g.user_id is not null
--           and g.deleted_at is null
--       ) as hedef,
--       (
--         select count(*) from public.bulletin_reads br
--         where br.bulletin_id = b.id and br.organization_id = p_org
--       ) as okunma
--     from public.daily_bulletins b
--     where b.organization_id = p_org
--       and b.status = 'published'
--       and b.bulletin_date between v_o_from and v_o_to
--       and (p_location_id is null or b.location_id = p_location_id)
--   ) t;
--
--   -- Duyuru — K8 hedef kuralı (audience='staff' → hedef 0, orana GİRMEZ).
--   select
--     coalesce(count(*), 0),
--     coalesce(sum(t.hedef) filter (where t.audience <> 'staff'), 0),
--     coalesce(sum(t.okuyan) filter (where t.audience <> 'staff'), 0)
--   into v_duyuru_yayin, v_duyuru_hedef, v_duyuru_okuyan
--   from (
--     select
--       a.id,
--       a.audience,
--       case
--         when a.audience = 'all' then (
--           select count(distinct g.user_id)
--           from public.children c
--           join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--           join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--           where c.organization_id = p_org
--             and c.status = 'active'
--             and c.deleted_at is null
--             and g.user_id is not null
--             and g.deleted_at is null
--         )
--         when a.audience = 'classes' then (
--           select count(distinct g.user_id)
--           from public.children c
--           join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--           join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--           where c.organization_id = p_org
--             and c.class_id = any(a.class_ids)
--             and c.status = 'active'
--             and c.deleted_at is null
--             and g.user_id is not null
--             and g.deleted_at is null
--         )
--         else 0
--       end as hedef,
--       (
--         select count(*) from public.announcement_reads ar
--         where ar.announcement_id = a.id and ar.organization_id = p_org
--       ) as okuyan
--     from public.announcements a
--     where a.organization_id = p_org
--       and a.published_at is not null
--       and (timezone('Europe/Istanbul', a.published_at))::date between p_from and p_to
--       and a.deleted_at is null
--       and (p_location_id is null or a.location_id = p_location_id)
--   ) t;
--
--   select
--     coalesce(sum(t.hedef) filter (where t.audience <> 'staff'), 0),
--     coalesce(sum(t.okuyan) filter (where t.audience <> 'staff'), 0)
--   into v_o_duyuru_hedef, v_o_duyuru_okuyan
--   from (
--     select
--       a.id,
--       a.audience,
--       case
--         when a.audience = 'all' then (
--           select count(distinct g.user_id)
--           from public.children c
--           join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--           join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--           where c.organization_id = p_org
--             and c.status = 'active'
--             and c.deleted_at is null
--             and g.user_id is not null
--             and g.deleted_at is null
--         )
--         when a.audience = 'classes' then (
--           select count(distinct g.user_id)
--           from public.children c
--           join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
--           join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
--           where c.organization_id = p_org
--             and c.class_id = any(a.class_ids)
--             and c.status = 'active'
--             and c.deleted_at is null
--             and g.user_id is not null
--             and g.deleted_at is null
--         )
--         else 0
--       end as hedef,
--       (
--         select count(*) from public.announcement_reads ar
--         where ar.announcement_id = a.id and ar.organization_id = p_org
--       ) as okuyan
--     from public.announcements a
--     where a.organization_id = p_org
--       and a.published_at is not null
--       and (timezone('Europe/Istanbul', a.published_at))::date between v_o_from and v_o_to
--       and a.deleted_at is null
--       and (p_location_id is null or a.location_id = p_location_id)
--   ) t;
--
--   -- Mesaj serisi — HAFTA İÇİN kampüs süzgeci UYGULANMAZ (messages.location_id
--   -- YOK, K4 notu). ISO hafta başı (Pazartesi).
--   select coalesce(jsonb_agg(jsonb_build_object('hafta', s.hafta, 'sayi', s.sayi) order by s.hafta), '[]'::jsonb)
--   into v_mesaj_seri
--   from (
--     select
--       to_char(date_trunc('week', (timezone('Europe/Istanbul', m.created_at))::date), 'YYYY-MM-DD') as hafta,
--       count(*) as sayi
--     from public.messages m
--     where m.organization_id = p_org
--       and (timezone('Europe/Istanbul', m.created_at))::date between p_from and p_to
--     group by 1
--   ) s;
--
--   return jsonb_build_object(
--     'gunluk_rapor', jsonb_build_object(
--       'yazilan', v_yazilan,
--       'beklenen', v_beklenen,
--       'oran', round(v_yazilan::numeric * 100 / nullif(v_beklenen, 0), 2)::numeric(5,2),
--       'onceki_oran', round(v_o_yazilan::numeric * 100 / nullif(v_o_beklenen, 0), 2)::numeric(5,2)
--     ),
--     'bulten', jsonb_build_object(
--       'yayinlanan', v_bulten_yayinlanan,
--       'okunma', v_bulten_okunma,
--       'hedef', v_bulten_hedef,
--       'oran', round(v_bulten_okunma::numeric * 100 / nullif(v_bulten_hedef, 0), 2)::numeric(5,2),
--       'onceki_oran', round(v_o_bulten_okunma::numeric * 100 / nullif(v_o_bulten_hedef, 0), 2)::numeric(5,2)
--     ),
--     'mesaj_seri', v_mesaj_seri,
--     'duyuru', jsonb_build_object(
--       'yayin', v_duyuru_yayin,
--       'okunma_orani', round(v_duyuru_okuyan::numeric * 100 / nullif(v_duyuru_hedef, 0), 2)::numeric(5,2),
--       'onceki_orani', round(v_o_duyuru_okuyan::numeric * 100 / nullif(v_o_duyuru_hedef, 0), 2)::numeric(5,2)
--     )
--   );
-- end;
-- $function$
--
-- ── get_pending_counts (önceki katalog gövdesi) ──
-- CREATE OR REPLACE FUNCTION public.get_pending_counts(p_org uuid, p_location uuid DEFAULT NULL::uuid)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text;
--   v_mazeret int;
--   v_izin int;
--   v_uyari int;
--   v_geciken_fatura int;
--   v_bayat_riza int;
--   v_okunmamis_mesaj int;
--   v_okunmamis_bulten int;
--   v_bekleyen_onay int;
--   v_dekont int;
--   v_eksik_evrak int;
--   v_gorusme_takip int;
-- begin
--   -- KAPI 1: biçim. Yalnız NULL kontrolü.
--   if p_org is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   -- KAPI 2: rol.
--   v_role := coalesce(public.current_role(p_org), '');
--   if v_role = '' then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
--   -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
--   -- (Y4-2: üyelik ifadesi `not in (select …)` yerine `not exists` — davranış aynı.)
--   if p_location is not null then
--     if not exists (
--       select 1 from locations l
--       where l.id = p_location and l.organization_id = p_org and l.is_active
--     ) then
--       raise exception 'gecersiz_girdi';
--     end if;
--     if v_role <> 'parent' and not exists (
--       select 1 from public.current_location_ids(p_org) as cl(id) where cl.id = p_location
--     ) then
--       raise exception 'gecersiz_girdi';
--     end if;
--   end if;
--
--   -- ══════════════════════════════════════════════════════════════════
--   -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
--   -- organization_id = p_org ELLE eklenir.
--   -- ══════════════════════════════════════════════════════════════════
--
--   if v_role in ('owner', 'admin') then
--     select count(*) into v_mazeret
--     from absence_notices a
--     where a.organization_id = p_org
--       and a.status = 'pending'
--       and (p_location is null or a.location_id = p_location);
--
--     select count(*) into v_izin
--     from staff_leaves s
--     where s.organization_id = p_org
--       and s.status = 'pending';
--
--     select count(*) into v_uyari
--     from attendance_alerts al
--     where al.organization_id = p_org
--       and al.durum = 'bekliyor';
--
--     select count(*) into v_geciken_fatura
--     from invoices i
--     where i.organization_id = p_org
--       and i.status = 'overdue'
--       and i.deleted_at is null
--       and (p_location is null or i.location_id = p_location);
--
--     select count(*) into v_bayat_riza
--     from consents c
--     left join lateral (
--       select lt.surum from legal_texts lt
--       where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
--       order by lt.yayinlandi_at desc, lt.id desc
--       limit 1
--     ) a on true
--     where c.organization_id = p_org
--       and c.granted = true
--       and c.revoked_at is null
--       and a.surum is not null
--       and c.text_version is distinct from a.surum
--       and (
--         (c.subject_type = 'child'
--           and exists (select 1 from children ch
--                       where ch.id = c.subject_id and ch.organization_id = c.organization_id
--                         and ch.deleted_at is null))
--         or
--         (c.subject_type = 'guardian'
--           and exists (select 1 from guardians g
--                       where g.id = c.subject_id and g.organization_id = c.organization_id
--                         and g.deleted_at is null))
--       );
--
--     select count(*) into v_dekont
--     from payment_receipts r
--     where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
--       and (p_location is null or r.location_id = p_location);
--
--     -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
--     -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
--     -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
--     -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
--     -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
--     -- süzgeci (roster CTE'yle AYNI).
--     select count(distinct r.id) into v_eksik_evrak
--     from (
--       select c.id, c.enrollment_date, c.special_education
--       from children c
--       where c.organization_id = p_org
--         and c.deleted_at is null
--         and c.status in ('active','on_leave')
--         and c.location_id in (select public.current_location_ids(p_org))
--         and (p_location is null or c.location_id = p_location)
--     ) r
--     join document_catalog dc on dc.organization_id = p_org and dc.aktif
--     left join child_documents cd
--       on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
--     where (dc.zorunluluk = 'zorunlu'
--            or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
--       and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
--            or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
--
--     -- gorusme_takip — Y4-2: takip günü İstanbul bugününe gelmiş / geçmiş ve "Takip tamamlandı"
--     -- işaretlenmemiş görüşme notu sayısı (follow_up_date boşsa sayılmaz). Kampüs süzgeci eksik_evrak
--     -- ile AYNI kalıp: current_location_ids(p_org) + p_location.
--     select count(*) into v_gorusme_takip
--     from guardian_meeting_notes n
--     where n.organization_id = p_org
--       and n.follow_up_done_at is null
--       and n.follow_up_date <= (now() at time zone 'Europe/Istanbul')::date
--       and n.location_id in (select public.current_location_ids(p_org))
--       and (p_location is null or n.location_id = p_location);
--
--     return jsonb_build_object(
--       'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
--       'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
--       'dekont', v_dekont, 'eksik_evrak', v_eksik_evrak,
--       'gorusme_takip', v_gorusme_takip
--     );
--
--   elsif v_role = 'teacher' then
--     select count(*) into v_mazeret
--     from absence_notices a
--     where a.organization_id = p_org
--       and a.status = 'pending'
--       and a.child_id in (select public.current_teacher_child_ids())
--       and (p_location is null or a.location_id = p_location);
--
--     select count(*) into v_uyari
--     from attendance_alerts al
--     where al.organization_id = p_org
--       and al.durum = 'bekliyor'
--       and al.child_id in (select public.current_teacher_child_ids());
--
--     -- eksik_evrak — teacher: owner/admin İLE AYNI r alt sorgusu + current_
--     -- teacher_child_ids() daraltması (roster CTE'nin `v_role='teacher'`
--     -- dalıyla AYNI kalıp).
--     select count(distinct r.id) into v_eksik_evrak
--     from (
--       select c.id, c.enrollment_date, c.special_education
--       from children c
--       where c.organization_id = p_org
--         and c.deleted_at is null
--         and c.status in ('active','on_leave')
--         and c.location_id in (select public.current_location_ids(p_org))
--         and (p_location is null or c.location_id = p_location)
--         and c.id in (select public.current_teacher_child_ids())
--     ) r
--     join document_catalog dc on dc.organization_id = p_org and dc.aktif
--     left join child_documents cd
--       on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
--     where (dc.zorunluluk = 'zorunlu'
--            or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
--       and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
--            or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
--
--     return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari, 'eksik_evrak', v_eksik_evrak);
--
--   elsif v_role = 'accounting' then
--     select count(*) into v_geciken_fatura
--     from invoices i
--     where i.organization_id = p_org
--       and i.status = 'overdue'
--       and i.deleted_at is null
--       and (p_location is null or i.location_id = p_location);
--
--     select count(*) into v_dekont
--     from payment_receipts r
--     where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
--       and (p_location is null or r.location_id = p_location);
--
--     return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);
--
--   elsif v_role = 'parent' then
--     select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
--     from (
--       select count(m.id) filter (
--         where m.sender_role = 'teacher'
--           and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
--       ) as cnt
--       from message_threads t
--       join messages m on m.thread_id = t.id
--       where t.organization_id = p_org
--         and t.child_id in (select public.current_guardian_child_ids())
--       group by t.id
--     ) x;
--
--     select count(*) into v_okunmamis_bulten
--     from daily_bulletins b
--     where b.organization_id = p_org
--       and b.status = 'published'
--       and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
--       and (p_location is null or b.location_id = p_location)
--       and not exists (
--         select 1 from bulletin_reads r
--         where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
--       );
--
--     select count(*) into v_bekleyen_onay
--     from children ch
--     cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
--     where ch.organization_id = p_org
--       and ch.deleted_at is null
--       and ch.id in (select public.current_guardian_child_ids())
--       and not exists (
--         select 1 from consents c
--         where c.organization_id = p_org
--           and c.subject_type = 'child'
--           and c.subject_id = ch.id
--           and c.consent_type = ct.consent_type
--           and c.granted
--           and c.revoked_at is null
--       );
--
--     -- eksik_evrak — parent: v_bekleyen_onay'ın (yukarıda) AYNI kalıbı — veli
--     -- lokasyon üyesi DEĞİLDİR (current_location_ids(p_org) veli için HER ZAMAN
--     -- boş küme döner, 20260811100000_g20_lokasyon_temel.sql:165-182 — rol
--     -- listesinde 'parent' yok), bu yüzden current_location_ids SÜZGECİ
--     -- UYGULANMAZ; p_location süzgeci de (v_bekleyen_onay ile AYNI ilke)
--     -- uygulanmaz — veli kendi çocuğunun kaydına lokasyon bağımsız erişir.
--     select count(distinct r.id) into v_eksik_evrak
--     from (
--       select c.id, c.enrollment_date, c.special_education
--       from children c
--       where c.organization_id = p_org
--         and c.deleted_at is null
--         and c.status in ('active','on_leave')
--         and c.id in (select public.current_guardian_child_ids())
--     ) r
--     join document_catalog dc on dc.organization_id = p_org and dc.aktif
--     left join child_documents cd
--       on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
--     where (dc.zorunluluk = 'zorunlu'
--            or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
--       and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
--            or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));
--
--     return jsonb_build_object(
--       'okunmamis_mesaj', v_okunmamis_mesaj,
--       'okunmamis_bulten', v_okunmamis_bulten,
--       'bekleyen_onay', v_bekleyen_onay,
--       'eksik_evrak', v_eksik_evrak
--     );
--   end if;
--
--   return '{}'::jsonb;
-- end;
-- $function$
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

drop function public.analytics_announcements(uuid, date, date, uuid);
drop function public.analytics_communication(uuid, date, date, uuid);

CREATE OR REPLACE FUNCTION public.get_pending_counts(p_org uuid, p_location uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_okunmamis_mesaj int;
  v_okunmamis_bulten int;
  v_bekleyen_onay int;
  v_eksik_evrak int;
  v_gorusme_takip int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
  -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
  -- (Y4-2: üyelik ifadesi `not in (select …)` yerine `not exists` — davranış aynı.)
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_role <> 'parent' and not exists (
      select 1 from public.current_location_ids(p_org) as cl(id) where cl.id = p_location
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
    -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
    -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
    -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
    -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
    -- süzgeci (roster CTE'yle AYNI).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    -- gorusme_takip — Y4-2: takip günü İstanbul bugününe gelmiş / geçmiş ve "Takip tamamlandı"
    -- işaretlenmemiş görüşme notu sayısı (follow_up_date boşsa sayılmaz). Kampüs süzgeci eksik_evrak
    -- ile AYNI kalıp: current_location_ids(p_org) + p_location.
    select count(*) into v_gorusme_takip
    from guardian_meeting_notes n
    where n.organization_id = p_org
      and n.follow_up_done_at is null
      and n.follow_up_date <= (now() at time zone 'Europe/Istanbul')::date
      and n.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or n.location_id = p_location);

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'eksik_evrak', v_eksik_evrak,
      'gorusme_takip', v_gorusme_takip
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- eksik_evrak — teacher: owner/admin İLE AYNI r alt sorgusu + current_
    -- teacher_child_ids() daraltması (roster CTE'nin `v_role='teacher'`
    -- dalıyla AYNI kalıp).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
        and c.id in (select public.current_teacher_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari, 'eksik_evrak', v_eksik_evrak);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    return jsonb_build_object('geciken_fatura', v_geciken_fatura);

  elsif v_role = 'parent' then
    select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
    from (
      select count(m.id) filter (
        where m.sender_role = 'teacher'
          and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
      ) as cnt
      from message_threads t
      join messages m on m.thread_id = t.id
      where t.organization_id = p_org
        and t.child_id in (select public.current_guardian_child_ids())
      group by t.id
    ) x;

    select count(*) into v_okunmamis_bulten
    from daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
      and (p_location is null or b.location_id = p_location)
      and not exists (
        select 1 from bulletin_reads r
        where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
      );

    select count(*) into v_bekleyen_onay
    from children ch
    cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
    where ch.organization_id = p_org
      and ch.deleted_at is null
      and ch.id in (select public.current_guardian_child_ids())
      and not exists (
        select 1 from consents c
        where c.organization_id = p_org
          and c.subject_type = 'child'
          and c.subject_id = ch.id
          and c.consent_type = ct.consent_type
          and c.granted
          and c.revoked_at is null
      );

    -- eksik_evrak — parent: v_bekleyen_onay'ın (yukarıda) AYNI kalıbı — veli
    -- lokasyon üyesi DEĞİLDİR (current_location_ids(p_org) veli için HER ZAMAN
    -- boş küme döner, 20260811100000_g20_lokasyon_temel.sql:165-182 — rol
    -- listesinde 'parent' yok), bu yüzden current_location_ids SÜZGECİ
    -- UYGULANMAZ; p_location süzgeci de (v_bekleyen_onay ile AYNI ilke)
    -- uygulanmaz — veli kendi çocuğunun kaydına lokasyon bağımsız erişir.
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.id in (select public.current_guardian_child_ids())
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay,
      'eksik_evrak', v_eksik_evrak
    );
  end if;

  return '{}'::jsonb;
end;
$function$
;
