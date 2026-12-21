-- G87-A/2 — analitik raporlar: iletişim/kartlar/duyuru RPC üçlüsü +
-- `admin_log_export` tavanının 2 000'den 50 000'e çıkarılması. Spec:
-- docs/superpowers/specs/2026-09-22-g87-analitik-raporlar-design.md §2.1
-- (madde 6-8) + §2.1 madde 9. Plan: docs/superpowers/plans/
-- 2026-09-22-g87-analitik-raporlar.md "Dalga A — Sonnet-B".
--
-- Bu migration Sonnet-A'nın `20260924110000_g87_analytics_a.sql`sinin
-- yarattığı `role_can(…,'analytics.view')` dalına VE `announcement_reads`
-- tablosuna GÜVENİR (damga sırası: 110000 < 120000, aynı `db reset`te A
-- ÖNCE uygulanır) — o iki nesne burada YENİDEN YARATILMAZ/DEĞİŞTİRİLMEZ.
--
-- ORTAK KAPI SIRASI (üç yeni fonksiyonun HEPSİNDE, Sonnet-A'nın attendance/
-- children fonksiyonlarıyla BİREBİR aynı metin — plan "Arayüzler"):
--   p_org is null                                    → gecersiz_girdi
--   not role_can(coalesce(current_role(p_org),''),
--                'analytics.view')                    → yetkisiz
--   p_to < p_from or (p_to - p_from) > 400            → gecersiz_girdi
--   p_location_id verildi ve current_location_ids(p_org) içinde değil → gecersiz_girdi
--   önceki aralık: v_gun := p_to - p_from + 1; v_o_from := p_from - v_gun;
--                  v_o_to := p_from - 1;
-- Üçü de `security definer set search_path = public` + üçlü revoke +
-- `grant execute … to authenticated`.
--
-- Oran biçimi (spec §2.1 giriş): `round(pay::numeric * 100 / nullif(payda,0),
-- 2)::numeric(5,2)` — payda 0 ise NULL (division-by-null → NULL, `round`
-- NULL'ı NULL bırakır). Tarih `'YYYY-MM-DD'`, ay `'YYYY-MM'`, hafta ISO
-- hafta başı (Pazartesi) `'YYYY-MM-DD'` — `timezone('Europe/Istanbul', …)`
-- ile İstanbul takvim gününe çevrilir (kalıp: 20260922100000_g72_deneme_
-- bitis_epostasi.sql:101/107, 20260921100000_g71_egilim_sistem.sql:45-52 —
-- codebase'in TÜM timestamptz→date dönüşümleri bu kalıbı kullanır).
--
-- K7/K8 "hedef veli" hesabı (bulten + duyuru — spec §0 K7/K8): bir sınıf/org
-- kapsamındaki AKTİF (`status='active'`, `deleted_at is null`) çocukların
-- PORTAL HESAPLI (`guardians.user_id is not null`, `guardians.deleted_at is
-- null`) velilerinin DISTINCT sayısı. `children`/`guardians`/`child_
-- guardians` join'lerinin HER BİRİ `organization_id = p_org` ile AYRI AYRI
-- süzülür (DEFINER fonksiyon RLS'i atlar — çok-kiracılı izolasyon burada
-- açıkça kodlanmak ZORUNDA, CLAUDE.md "Çok kiracılılık" bölümü).
--
-- `messages` tablosunda `location_id` YOK (K4 not) — mesaj serisi kampüs
-- süzgeci UYGULAMAZ, yalnız `organization_id` ile süzülür.
--
-- "NOT IN + alt sorgu" kalıbı HİÇ KULLANILMAZ (yalnız `exists`/`= any`/
-- `in (select …)` pozitif kalıpları — Aşama 7 dersi).
--
-- GERİ ALMA (rollback — ters sırada):
--   drop function if exists public.analytics_announcements(uuid, date, date, uuid);
--   drop function if exists public.analytics_cards(uuid, date, date, uuid);
--   drop function if exists public.analytics_communication(uuid, date, date, uuid);
--   -- admin_log_export: 20260914100000_g60b_platform_duyuru.sql:378-421
--   -- gövdesini `v_satir > 2000` İLE (50000 DEĞİL) `create or replace` ile
--   -- AYNEN geri yükle.

-- ════════════════════════════════════════════════════════════════════
-- 1. analytics_communication — spec §2.1-6.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.analytics_communication(
  p_org uuid,
  p_from date,
  p_to date,
  p_location_id uuid default null
)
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
  v_aktif_cocuk int;
  v_hafta_ici int;
  v_o_hafta_ici int;
  v_beklenen int;
  v_o_beklenen int;
  v_yazilan int;
  v_o_yazilan int;
  v_bulten_hedef int;
  v_bulten_okunma int;
  v_bulten_yayinlanan int;
  v_o_bulten_hedef int;
  v_o_bulten_okunma int;
  v_duyuru_yayin int;
  v_duyuru_hedef int;
  v_duyuru_okuyan int;
  v_o_duyuru_hedef int;
  v_o_duyuru_okuyan int;
  v_mesaj_seri jsonb;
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
    select 1 from public.current_location_ids(p_org) l where l = p_location_id
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_gun := p_to - p_from + 1;
  v_o_from := p_from - v_gun;
  v_o_to := p_from - 1;

  -- Aktif çocuk sayısı ANLIK (K6 ilkesiyle aynı — durum geçmişi tutulmuyor,
  -- hem cari hem önceki dönem "beklenen" hesabı AYNI anlık sayıyı kullanır).
  select count(*) into v_aktif_cocuk
  from public.children c
  where c.organization_id = p_org
    and c.status = 'active'
    and c.deleted_at is null
    and (p_location_id is null or c.location_id = p_location_id);

  select count(*) into v_hafta_ici
  from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
  where extract(isodow from d) <= 5;

  select count(*) into v_o_hafta_ici
  from generate_series(v_o_from::timestamp, v_o_to::timestamp, interval '1 day') d
  where extract(isodow from d) <= 5;

  v_beklenen := v_aktif_cocuk * v_hafta_ici;
  v_o_beklenen := v_aktif_cocuk * v_o_hafta_ici;

  select count(*) into v_yazilan
  from public.daily_reports r
  where r.organization_id = p_org
    and r.published_at is not null
    and r.date between p_from and p_to
    and (p_location_id is null or r.location_id = p_location_id);

  select count(*) into v_o_yazilan
  from public.daily_reports r
  where r.organization_id = p_org
    and r.published_at is not null
    and r.date between v_o_from and v_o_to
    and (p_location_id is null or r.location_id = p_location_id);

  -- Bülten hedef/okunma — her yayımlanmış bülten için sınıfının AKTİF
  -- çocuklarının PORTAL HESAPLI velileri (distinct, bülten başına toplanır).
  select coalesce(sum(t.hedef), 0), coalesce(sum(t.okunma), 0), coalesce(count(*), 0)
  into v_bulten_hedef, v_bulten_okunma, v_bulten_yayinlanan
  from (
    select
      b.id,
      (
        select count(distinct g.user_id)
        from public.children c
        join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
        join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
        where c.organization_id = p_org
          and c.class_id = b.class_id
          and c.status = 'active'
          and c.deleted_at is null
          and g.user_id is not null
          and g.deleted_at is null
      ) as hedef,
      (
        select count(*) from public.bulletin_reads br
        where br.bulletin_id = b.id and br.organization_id = p_org
      ) as okunma
    from public.daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and b.bulletin_date between p_from and p_to
      and (p_location_id is null or b.location_id = p_location_id)
  ) t;

  select coalesce(sum(t.hedef), 0), coalesce(sum(t.okunma), 0)
  into v_o_bulten_hedef, v_o_bulten_okunma
  from (
    select
      b.id,
      (
        select count(distinct g.user_id)
        from public.children c
        join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
        join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
        where c.organization_id = p_org
          and c.class_id = b.class_id
          and c.status = 'active'
          and c.deleted_at is null
          and g.user_id is not null
          and g.deleted_at is null
      ) as hedef,
      (
        select count(*) from public.bulletin_reads br
        where br.bulletin_id = b.id and br.organization_id = p_org
      ) as okunma
    from public.daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and b.bulletin_date between v_o_from and v_o_to
      and (p_location_id is null or b.location_id = p_location_id)
  ) t;

  -- Duyuru — K8 hedef kuralı (audience='staff' → hedef 0, orana GİRMEZ).
  select
    coalesce(count(*), 0),
    coalesce(sum(t.hedef) filter (where t.audience <> 'staff'), 0),
    coalesce(sum(t.okuyan) filter (where t.audience <> 'staff'), 0)
  into v_duyuru_yayin, v_duyuru_hedef, v_duyuru_okuyan
  from (
    select
      a.id,
      a.audience,
      case
        when a.audience = 'all' then (
          select count(distinct g.user_id)
          from public.children c
          join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
          join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
          where c.organization_id = p_org
            and c.status = 'active'
            and c.deleted_at is null
            and g.user_id is not null
            and g.deleted_at is null
        )
        when a.audience = 'classes' then (
          select count(distinct g.user_id)
          from public.children c
          join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
          join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
          where c.organization_id = p_org
            and c.class_id = any(a.class_ids)
            and c.status = 'active'
            and c.deleted_at is null
            and g.user_id is not null
            and g.deleted_at is null
        )
        else 0
      end as hedef,
      (
        select count(*) from public.announcement_reads ar
        where ar.announcement_id = a.id and ar.organization_id = p_org
      ) as okuyan
    from public.announcements a
    where a.organization_id = p_org
      and a.published_at is not null
      and (timezone('Europe/Istanbul', a.published_at))::date between p_from and p_to
      and a.deleted_at is null
      and (p_location_id is null or a.location_id = p_location_id)
  ) t;

  select
    coalesce(sum(t.hedef) filter (where t.audience <> 'staff'), 0),
    coalesce(sum(t.okuyan) filter (where t.audience <> 'staff'), 0)
  into v_o_duyuru_hedef, v_o_duyuru_okuyan
  from (
    select
      a.id,
      a.audience,
      case
        when a.audience = 'all' then (
          select count(distinct g.user_id)
          from public.children c
          join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
          join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
          where c.organization_id = p_org
            and c.status = 'active'
            and c.deleted_at is null
            and g.user_id is not null
            and g.deleted_at is null
        )
        when a.audience = 'classes' then (
          select count(distinct g.user_id)
          from public.children c
          join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
          join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
          where c.organization_id = p_org
            and c.class_id = any(a.class_ids)
            and c.status = 'active'
            and c.deleted_at is null
            and g.user_id is not null
            and g.deleted_at is null
        )
        else 0
      end as hedef,
      (
        select count(*) from public.announcement_reads ar
        where ar.announcement_id = a.id and ar.organization_id = p_org
      ) as okuyan
    from public.announcements a
    where a.organization_id = p_org
      and a.published_at is not null
      and (timezone('Europe/Istanbul', a.published_at))::date between v_o_from and v_o_to
      and a.deleted_at is null
      and (p_location_id is null or a.location_id = p_location_id)
  ) t;

  -- Mesaj serisi — HAFTA İÇİN kampüs süzgeci UYGULANMAZ (messages.location_id
  -- YOK, K4 notu). ISO hafta başı (Pazartesi).
  select coalesce(jsonb_agg(jsonb_build_object('hafta', s.hafta, 'sayi', s.sayi) order by s.hafta), '[]'::jsonb)
  into v_mesaj_seri
  from (
    select
      to_char(date_trunc('week', (timezone('Europe/Istanbul', m.created_at))::date), 'YYYY-MM-DD') as hafta,
      count(*) as sayi
    from public.messages m
    where m.organization_id = p_org
      and (timezone('Europe/Istanbul', m.created_at))::date between p_from and p_to
    group by 1
  ) s;

  return jsonb_build_object(
    'gunluk_rapor', jsonb_build_object(
      'yazilan', v_yazilan,
      'beklenen', v_beklenen,
      'oran', round(v_yazilan::numeric * 100 / nullif(v_beklenen, 0), 2)::numeric(5,2),
      'onceki_oran', round(v_o_yazilan::numeric * 100 / nullif(v_o_beklenen, 0), 2)::numeric(5,2)
    ),
    'bulten', jsonb_build_object(
      'yayinlanan', v_bulten_yayinlanan,
      'okunma', v_bulten_okunma,
      'hedef', v_bulten_hedef,
      'oran', round(v_bulten_okunma::numeric * 100 / nullif(v_bulten_hedef, 0), 2)::numeric(5,2),
      'onceki_oran', round(v_o_bulten_okunma::numeric * 100 / nullif(v_o_bulten_hedef, 0), 2)::numeric(5,2)
    ),
    'mesaj_seri', v_mesaj_seri,
    'duyuru', jsonb_build_object(
      'yayin', v_duyuru_yayin,
      'okunma_orani', round(v_duyuru_okuyan::numeric * 100 / nullif(v_duyuru_hedef, 0), 2)::numeric(5,2),
      'onceki_orani', round(v_o_duyuru_okuyan::numeric * 100 / nullif(v_o_duyuru_hedef, 0), 2)::numeric(5,2)
    )
  );
end;
$$;

revoke all on function public.analytics_communication(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.analytics_communication(uuid, date, date, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. analytics_cards — spec §2.1-7.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.analytics_cards(
  p_org uuid,
  p_from date,
  p_to date,
  p_location_id uuid default null
)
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
  v_faturalanan numeric;
  v_tahsil numeric;
  v_o_faturalanan numeric;
  v_o_tahsil numeric;
  v_gecikmis int;
  v_cari text;
  v_ilk_yil int;
  v_kura_donem text;
  v_lottery_id uuid;
  v_lottery_period text;
  v_lottery_title text;
  v_lottery_status text;
  v_lottery_quota int;
  v_basvuru int;
  v_yerlesen int;
  v_kura jsonb;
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
    select 1 from public.current_location_ids(p_org) l where l = p_location_id
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_gun := p_to - p_from + 1;
  v_o_from := p_from - v_gun;
  v_o_to := p_from - 1;

  -- Tahsilat: dönemde vadesi gelen, iptal edilmemiş faturalar + o faturalara
  -- bağlı TÜM ödemeler (partial dahil; cancelled fatura hem paydan hem
  -- paydan-bağlı ödemelerden DIŞARIDA — K9).
  select coalesce(sum(i.amount), 0), coalesce(sum(p.tutar), 0)
  into v_faturalanan, v_tahsil
  from public.invoices i
  left join lateral (
    select sum(pay.amount) as tutar
    from public.payments pay
    where pay.invoice_id = i.id and pay.organization_id = p_org
  ) p on true
  where i.organization_id = p_org
    and i.due_date between p_from and p_to
    and i.status <> 'cancelled'
    and i.deleted_at is null
    and (p_location_id is null or i.location_id = p_location_id);

  select coalesce(sum(i.amount), 0), coalesce(sum(p.tutar), 0)
  into v_o_faturalanan, v_o_tahsil
  from public.invoices i
  left join lateral (
    select sum(pay.amount) as tutar
    from public.payments pay
    where pay.invoice_id = i.id and pay.organization_id = p_org
  ) p on true
  where i.organization_id = p_org
    and i.due_date between v_o_from and v_o_to
    and i.status <> 'cancelled'
    and i.deleted_at is null
    and (p_location_id is null or i.location_id = p_location_id);

  -- Gecikmiş: ANLIK sayım (dönemden bağımsız — spec §2.1-7).
  select count(*) into v_gecikmis
  from public.invoices i
  where i.organization_id = p_org
    and i.status = 'overdue'
    and i.deleted_at is null
    and (p_location_id is null or i.location_id = p_location_id);

  -- Kura dönemi = cari eğitim yılının BİR YIL İLERİSİ (defaultApplicationPeriod
  -- kuralıyla AYNI formül — apps/web/src/features/lottery/api.ts:2045-2052).
  v_cari := public.cari_egitim_yili(p_org, p_to);
  v_ilk_yil := left(v_cari, 4)::int;
  v_kura_donem := (v_ilk_yil + 1)::text || '-' || (v_ilk_yil + 2)::text;

  select l.id, l.period, l.title, l.status, l.quota
  into v_lottery_id, v_lottery_period, v_lottery_title, v_lottery_status, v_lottery_quota
  from public.lotteries l
  where l.organization_id = p_org
    and l.period = v_kura_donem
    and (p_location_id is null or l.location_id = p_location_id)
  order by l.created_at desc
  limit 1;

  if v_lottery_id is not null then
    select count(*) into v_basvuru
    from public.applications a
    where a.organization_id = p_org
      and a.period = v_kura_donem
      and a.deleted_at is null;

    select count(*) into v_yerlesen
    from public.lottery_results lr
    where lr.lottery_id = v_lottery_id
      and lr.organization_id = p_org
      and lr.outcome = 'placed';

    v_kura := jsonb_build_object(
      'lottery_id', v_lottery_id,
      'period', v_lottery_period,
      'title', v_lottery_title,
      'status', v_lottery_status,
      'basvuru', v_basvuru,
      'kontenjan', v_lottery_quota,
      'yerlesen', v_yerlesen
    );
  else
    v_kura := null;
  end if;

  return jsonb_build_object(
    'tahsilat', jsonb_build_object(
      'faturalanan', v_faturalanan,
      'tahsil', v_tahsil,
      'oran', round(v_tahsil * 100 / nullif(v_faturalanan, 0), 2)::numeric(5,2),
      'onceki_oran', round(v_o_tahsil * 100 / nullif(v_o_faturalanan, 0), 2)::numeric(5,2),
      'gecikmis', v_gecikmis
    ),
    'kura', v_kura
  );
end;
$$;

revoke all on function public.analytics_cards(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.analytics_cards(uuid, date, date, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. analytics_announcements — spec §2.1-8.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.analytics_announcements(
  p_org uuid,
  p_from date,
  p_to date,
  p_location_id uuid default null
)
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
  v_duyurular jsonb;
  v_aylik jsonb;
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
    select 1 from public.current_location_ids(p_org) l where l = p_location_id
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_gun := p_to - p_from + 1;
  v_o_from := p_from - v_gun;
  v_o_to := p_from - 1;

  -- Duyuru listesi: yayın tarihine göre AZALAN (yeni→eski), en çok 200
  -- satır. Hedef K8 kuralıyla; `staff` hedefsizdir (oran = null).
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'published_at', to_char(t.published_at_local, 'YYYY-MM-DD'),
        'audience', t.audience,
        'hedef', t.hedef,
        'okuyan', t.okuyan,
        'oran', round(t.okuyan::numeric * 100 / nullif(t.hedef, 0), 2)::numeric(5,2)
      )
      order by t.published_at desc
    ),
    '[]'::jsonb
  )
  into v_duyurular
  from (
    select
      a.id,
      a.title,
      a.published_at,
      (timezone('Europe/Istanbul', a.published_at))::date as published_at_local,
      a.audience,
      case
        when a.audience = 'all' then (
          select count(distinct g.user_id)
          from public.children c
          join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
          join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
          where c.organization_id = p_org
            and c.status = 'active'
            and c.deleted_at is null
            and g.user_id is not null
            and g.deleted_at is null
        )
        when a.audience = 'classes' then (
          select count(distinct g.user_id)
          from public.children c
          join public.child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
          join public.guardians g on g.id = cg.guardian_id and g.organization_id = p_org
          where c.organization_id = p_org
            and c.class_id = any(a.class_ids)
            and c.status = 'active'
            and c.deleted_at is null
            and g.user_id is not null
            and g.deleted_at is null
        )
        else 0
      end as hedef,
      (
        select count(*) from public.announcement_reads ar
        where ar.announcement_id = a.id and ar.organization_id = p_org
      ) as okuyan
    from public.announcements a
    where a.organization_id = p_org
      and a.published_at is not null
      and (timezone('Europe/Istanbul', a.published_at))::date between p_from and p_to
      and a.deleted_at is null
      and (p_location_id is null or a.location_id = p_location_id)
    order by a.published_at desc
    limit 200
  ) t;

  -- Aylık kırılım: audience başına yayın sayısı (ay artan).
  select coalesce(
    jsonb_agg(
      jsonb_build_object('ay', s.ay, 'all', s.all_sayi, 'classes', s.classes_sayi, 'staff', s.staff_sayi)
      order by s.ay
    ),
    '[]'::jsonb
  )
  into v_aylik
  from (
    select
      to_char(date_trunc('month', timezone('Europe/Istanbul', a.published_at)), 'YYYY-MM') as ay,
      count(*) filter (where a.audience = 'all') as all_sayi,
      count(*) filter (where a.audience = 'classes') as classes_sayi,
      count(*) filter (where a.audience = 'staff') as staff_sayi
    from public.announcements a
    where a.organization_id = p_org
      and a.published_at is not null
      and (timezone('Europe/Istanbul', a.published_at))::date between p_from and p_to
      and a.deleted_at is null
      and (p_location_id is null or a.location_id = p_location_id)
    group by 1
  ) s;

  return jsonb_build_object('duyurular', v_duyurular, 'aylik', v_aylik);
end;
$$;

revoke all on function public.analytics_announcements(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.analytics_announcements(uuid, date, date, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_log_export — create or replace. Gövde 20260914100000_g60b_
--    platform_duyuru.sql:378-421 ile BİREBİR AYNI; TEK fark
--    `v_satir > 2000` → `v_satir > 50000` (K13 — Dalga D'nin EF `export`
--    eylemi bu tavana dayanır).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_log_export(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liste text;
  v_satir int;
  v_filtre jsonb;
begin
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p is null then raise exception 'gecersiz_girdi'; end if;

  v_liste := p->>'liste';
  if v_liste is null or v_liste not in ('okullar','talepler','denetim') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_satir := nullif(p->>'satir_sayisi','')::int;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_satir is null or v_satir < 0 or v_satir > 50000 then
    raise exception 'gecersiz_girdi';
  end if;

  v_filtre := coalesce(p->'filtre', '{}'::jsonb);
  if jsonb_typeof(v_filtre) <> 'object' or pg_column_size(v_filtre) > 1024 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'platform.export', v_liste, null,
          jsonb_build_object('filtre', v_filtre, 'satir_sayisi', v_satir));
end;
$$;

revoke all on function public.admin_log_export(jsonb) from public, anon, authenticated;
grant execute on function public.admin_log_export(jsonb) to authenticated;
