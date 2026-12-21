# G35 — Platform Admin Paneli AP1 (İskelet + Dashboard) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Platform sahibinin satış-sonrası yönetim panelinin iskeleti: AdminShell kabuğu + Genel Bakış dashboard'u + okul detay sayfası + plan kataloğu yönetimi.

**Architecture:** Yeni tablo YOK — 5 yeni SECURITY DEFINER RPC (mevcut `is_platform_admin` coalesce fail-closed kapı kalıbının kopyası) + `platform-admin` EF'e 5 yeni action + `/admin` ağacına ayrı AdminShell kabuğu (okul AppShell'ine sıfır dokunuş). RLS'e dokunulmaz; cross-tenant erişim yalnız DEFINER RPC'lerden.

**Tech Stack:** React 19 + react-router v7 API + TanStack Query + Tailwind v4 token sistemi + Supabase (Postgres/RLS/EF) + pgTAP + vitest.

**Spec:** `docs/superpowers/specs/2026-08-24-platform-admin-panel-ap1-design.md` (kullanıcı onaylı K1-K5 kararları orada).

## Global Constraints

- Migration damgaları dizindeki EN BÜYÜK damgadan (`20260827160000`) BÜYÜK: bu planda `20260828100000` ve `20260828110000`. Her migration başına rollback SQL'i yorum olarak yazılır.
- RLS DEĞİŞMEZ: hiçbir policy `is_platform_admin` tanımaya başlamaz. Yeni tablo yok, o yüzden yeni RLS/revoke/mfa_aal2_kapisi işi de yok.
- Her yeni RPC'nin İLK satırı koşulsuz kapı: `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;` — ÜÇ KAPI'sız (platform yönetimi kiracı aboneliğine tabi değil, 20260804130000 başlık yorumu emsal).
- EF hata haritası AYNEN: `yetkisiz=401 / gecersiz_girdi=400 / bulunamadi=404 / cakisma=409`, eşleşmeyen 500 `bilinmeyen`.
- KVKK sınırı (K1): çocuk/veli KİŞİSEL verisi hiçbir yeni RPC'den dönmez. Personel listesi ad/rol/e-posta/katılım ile sınırlı. Audit görünümü yalnız platform-aksiyon kataloğu.
- UI: ham hex ve rastgele ölçü (`w-[347px]`) YASAK; `dark:` öneki YASAK; ekranda ham `<button>`/`<input>` yok — yalnız `components/ui`; Badge yalnız DURUM (5 tone), kimlik/kategori accent pill. Kullanıcıya görünen her metin `messages.ts` sözlüklerinden (hardcoded string yasak).
- DB enum/status değerleri değişmez; etiketler label map'ten.
- Yeni npm paketi YOK (recharts zaten var ama bu seride kullanılmaz — dashboard dağılımı token-tabanlı basit çubuklar).
- Audit: yeni aksiyon `plan.catalog_updated` ÖNCE `packages/shared/src/audit-actions.ts` kataloğuna, SONRA SQL'e (§7.2c disiplini).
- Süreç: tüm iş `dev` dalında, görev başına bir commit (tip yalnız `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`), push YOK.
- Komutlar: vitest/build/lint `apps/web` içinde (`npm run test`, `npm run build`, `npm run lint`, `npm run check:bundle`); pgTAP repo kökünde `npx supabase db reset; npx supabase test db`.
- Doğrulanmış şema ayrıntıları (varsayma): `organization_members.joined_at` (created_at DEĞİL) · `audit_log.id` bigserial (uuid DEĞİL) · `classes.deleted_at` var · `plans(code,name,price_monthly,currency,max_children,max_staff,features,is_active)` (+`ai_daily_limit` sonradan; bu seride ai_daily_limit DÜZENLENMEZ — kapsam K3).

---

### Görev 1: Okuma RPC'leri migration'ı + pgTAP

**Files:**
- Create: `supabase/migrations/20260828100000_g35_platform_panel_okuma_rpc.sql`
- Create: `supabase/tests/database/87_g35_platform_panel.sql`

**Interfaces:**
- Produces (Görev 3'ün EF'i ve Görev 4'ün api katmanı bunlara bağlanır):
  - `admin_dashboard_stats() returns jsonb` — anahtarlar: `okul_sayisi, aktif_abonelik, mrr, talep_30g, yeni_okul_30g, durum_dagilimi{trialing,active,past_due,cancelled,yok}, donusum{deneme_baslatan,ucretliye_gecen}, yaklasan[{organization_id,organization_name,plan_code,subscription_status,current_period_end}]`
  - `admin_get_organization(p_organization_id uuid) returns jsonb` — `kunye{id,name,status,created_at}, kurucu{full_name,email}|null, sayilar{cocuk,personel,veli,sinif}, abonelik_gecmisi[{id,plan_code,plan_name,status,current_period_end,created_at,note,feature_overrides}]`
  - `admin_list_org_staff(p_organization_id uuid) returns table(user_id uuid, full_name text, email text, role text, joined_at timestamptz)`
  - `admin_list_org_audit(p_organization_id uuid, p_limit int default 50) returns table(id bigint, action text, created_at timestamptz, diff jsonb, actor_email text)`

- [x] **Step 1: Migration dosyasını yaz**

`supabase/migrations/20260828100000_g35_platform_panel_okuma_rpc.sql`:

```sql
-- G35 AP1 (docs/plans/35-platform-panel-ap1.md Görev 1) — platform paneli
-- OKUMA katmanı: 4 SECURITY DEFINER RPC. Kalıp: 20260804130000_platform_admin_
-- rpc.sql AYNEN (koşulsuz ilk-satır is_platform_admin kapısı, ÜÇ KAPI'sız —
-- başlık yorumundaki gerekçe aynen geçerli). RLS DEĞİŞMEDİ; platform admin'in
-- kiracı tablolarına doğrudan SELECT'i hâlâ YOK.
--
-- KVKK sınırı (spec K1): çocuk/veli KİŞİSEL verisi bu RPC'lerin HİÇBİRİNDEN
-- dönmez — yalnız SAYILAR. Personel listesi ad/rol/e-posta/katılım ile sınırlı.
-- admin_list_org_audit yalnız PLATFORM aksiyon kataloğunu döner (okul-içi
-- olay kayıtları sızmaz).
--
-- Rollback:
--   drop function if exists public.admin_dashboard_stats();
--   drop function if exists public.admin_get_organization(uuid);
--   drop function if exists public.admin_list_org_staff(uuid);
--   drop function if exists public.admin_list_org_audit(uuid, int);

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_dashboard_stats — Genel Bakış tek çağrısı. "Güncel abonelik"
--    semantiği admin_list_organizations İLE AYNI: durumdan bağımsız
--    order by created_at desc limit 1 (fetchSubscription ikizi).
--    MRR = YALNIZ status='active' satırların plan fiyat toplamı (spec §5 —
--    trialing/past_due dahil DEĞİL; TAHMİNİ gelir, tahsilat kaydı değil).
--    talep_30g = audit_log türevi (AP2'ye kadar dürüst geçici model,
--    spec §5 "bekleyen kuyruk DENMEZ").
--    donusum = ücretli plana geçmiş okul ÷ deneme başlatmış okul (all-time,
--    distinct org — spec §5'in netleştirilmiş tanımı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  with guncel as (
    select o.id as organization_id, o.name as organization_name,
           s.plan_code, s.status as subscription_status, s.current_period_end
    from organizations o
    left join lateral (
      select sub.plan_code, sub.status, sub.current_period_end
      from subscriptions sub
      where sub.organization_id = o.id
      order by sub.created_at desc
      limit 1
    ) s on true
  )
  select jsonb_build_object(
    'okul_sayisi', (select count(*) from organizations),
    'aktif_abonelik', (select count(*) from guncel where subscription_status = 'active'),
    'mrr', coalesce((
      select sum(pl.price_monthly)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active'
    ), 0),
    'talep_30g', (
      select count(*) from audit_log al
      where al.action = 'subscription.upgrade_requested'
        and al.created_at > now() - interval '30 days'
    ),
    'yeni_okul_30g', (select count(*) from organizations where created_at > now() - interval '30 days'),
    'durum_dagilimi', (
      select jsonb_build_object(
        'trialing',  count(*) filter (where subscription_status = 'trialing'),
        'active',    count(*) filter (where subscription_status = 'active'),
        'past_due',  count(*) filter (where subscription_status = 'past_due'),
        'cancelled', count(*) filter (where subscription_status = 'cancelled'),
        'yok',       count(*) filter (where subscription_status is null)
      ) from guncel
    ),
    'donusum', jsonb_build_object(
      'deneme_baslatan', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code = 'trial'),
      'ucretliye_gecen', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code <> 'trial')
    ),
    'yaklasan', coalesce((
      select jsonb_agg(jsonb_build_object(
        'organization_id', g.organization_id,
        'organization_name', g.organization_name,
        'plan_code', g.plan_code,
        'subscription_status', g.subscription_status,
        'current_period_end', g.current_period_end
      ) order by g.current_period_end asc)
      from guncel g
      where g.subscription_status in ('trialing','active','past_due')
        and g.current_period_end between now() and now() + interval '7 days'
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

revoke execute on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_get_organization — okul detayı: künye + kurucu + sayılar +
--    abonelik geçmişi (note DAHİL — platform admin note'u zaten kendi DEFINER
--    yolundan okur, kolon-grant daraltması istemci rollerini bağlıyordu).
--    Kurucu: en eski katılımlı aktif owner (birden çok owner olabilir);
--    hiç aktif owner yoksa null.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_get_organization(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  select jsonb_build_object(
    'kunye', (
      select jsonb_build_object('id', o.id, 'name', o.name, 'status', o.status, 'created_at', o.created_at)
      from organizations o where o.id = p_organization_id
    ),
    'kurucu', (
      select jsonb_build_object('full_name', pr.full_name, 'email', u.email)
      from organization_members m
      join profiles pr on pr.id = m.user_id
      join auth.users u on u.id = m.user_id
      where m.organization_id = p_organization_id and m.role = 'owner' and m.status = 'active'
      order by m.joined_at asc
      limit 1
    ),
    'sayilar', jsonb_build_object(
      'cocuk', (
        select count(*) from children c
        where c.organization_id = p_organization_id and c.status = 'active' and c.deleted_at is null
      ),
      'personel', (
        select count(*) from organization_members m
        where m.organization_id = p_organization_id and m.status = 'active'
          and m.role in ('owner','admin','teacher','accounting')
      ),
      'veli', (
        select count(*) from organization_members m
        where m.organization_id = p_organization_id and m.status = 'active' and m.role = 'parent'
      ),
      'sinif', (
        select count(*) from classes cl
        where cl.organization_id = p_organization_id and cl.deleted_at is null
      )
    ),
    'abonelik_gecmisi', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'plan_code', s.plan_code, 'plan_name', pl.name, 'status', s.status,
        'current_period_end', s.current_period_end, 'created_at', s.created_at,
        'note', s.note, 'feature_overrides', coalesce(s.feature_overrides, '{}'::jsonb)
      ) order by s.created_at desc)
      from subscriptions s join plans pl on pl.code = s.plan_code
      where s.organization_id = p_organization_id
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

revoke execute on function public.admin_get_organization(uuid) from public;
grant execute on function public.admin_get_organization(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_list_org_staff — personel listesi (K1: ad/rol/e-posta/katılım,
--    BU KADAR). parent bilinçli DIŞARIDA. Rol sırası: owner→admin→teacher→
--    accounting, sonra ada göre.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_org_staff(p_organization_id uuid)
returns table (user_id uuid, full_name text, email text, role text, joined_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  return query
  select m.user_id, pr.full_name, u.email::text, m.role, m.joined_at
  from organization_members m
  join profiles pr on pr.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
    and m.status = 'active'
    and m.role in ('owner','admin','teacher','accounting')
  order by array_position(array['owner','admin','teacher','accounting'], m.role), pr.full_name;
end;
$$;

revoke execute on function public.admin_list_org_staff(uuid) from public;
grant execute on function public.admin_list_org_staff(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_list_org_audit — o okula yapılmış PLATFORM işlemleri. Kapalı
--    aksiyon listesi (kiracı-içi olaylar SIZMAZ — K1); upgrade_requested
--    DAHİL (okulun talep geçmişi platform bağlamıdır). audit_log.id
--    bigserial → bigint döner.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_org_audit(p_organization_id uuid, p_limit int default 50)
returns table (id bigint, action text, created_at timestamptz, diff jsonb, actor_email text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  return query
  select al.id, al.action, al.created_at, al.diff, u.email::text
  from audit_log al
  left join auth.users u on u.id = al.actor_id
  where al.organization_id = p_organization_id
    and al.action in ('subscription.extended','subscription.plan_changed','org.suspended',
                      'org.reactivated','feature.override_changed','subscription.upgrade_requested')
  order by al.created_at desc
  limit v_limit;
end;
$$;

revoke execute on function public.admin_list_org_audit(uuid, int) from public;
grant execute on function public.admin_list_org_audit(uuid, int) to authenticated, service_role;
```

- [x] **Step 2: pgTAP dosyasını yaz**

`supabase/tests/database/87_g35_platform_panel.sql` — fikstür ve rol-geçiş disiplini `24_platform_admin.sql` İLE AYNI ('87...' önekli bağımsız kimlikler; RPC çağrısı `set local role authenticated` + `request.jwt.claims`, ham doğrulama `reset role`; `throws_ok` 4-argümanlı):

```sql
-- G35 AP1 Görev 1 — 4 okuma RPC'sinin pgTAP'ı. Kalıp: 24_platform_admin.sql
-- (fikstür + rol-geçiş dersleri başlık yorumunda — AYNEN geçerli).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- Kurulum (superuser): Org A87 (trial abonelik, bitişe 3 gün — "yaklasan"
-- hedefi; 1 aktif çocuk + owner ve teacher üye + 1 sınıf + 1 upgrade_requested
-- audit satırı) · Org B87 (starter→pro geçmişi: cancelled trial satırı + aktif
-- pro satırı; parent üye — personel listesine GİRMEMELİ) · platform-admin87
-- (org üyeliği YOK, is_platform_admin=true) · owner A87 (bayraksız negatif).
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa87-0000-0000-0000-000000000001','authenticated','authenticated','owner-a87@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbb87-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a87@test.local'),
  ('00000000-0000-0000-0000-000000000000','cccccc87-0000-0000-0000-000000000001','authenticated','authenticated','owner-b87@test.local'),
  ('00000000-0000-0000-0000-000000000000','dddddd87-0000-0000-0000-000000000001','authenticated','authenticated','parent-b87@test.local'),
  ('00000000-0000-0000-0000-000000000000','eeeeee87-0000-0000-0000-000000000001','authenticated','authenticated','padmin-87@test.local');

update profiles set is_platform_admin = true where id = 'eeeeee87-0000-0000-0000-000000000001';
update profiles set full_name = 'Owner A87' where id = 'aaaaaa87-0000-0000-0000-000000000001';

insert into organizations (id, name, slug) values
  ('87101010-1010-1010-1010-101010101011','Okul A87','okul-a87-test'),
  ('87101010-1010-1010-1010-101010101012','Okul B87','okul-b87-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('87101010-1010-1010-1010-101010101011','aaaaaa87-0000-0000-0000-000000000001','owner','active'),
  ('87101010-1010-1010-1010-101010101011','bbbbbb87-0000-0000-0000-000000000001','teacher','active'),
  ('87101010-1010-1010-1010-101010101012','cccccc87-0000-0000-0000-000000000001','owner','active'),
  ('87101010-1010-1010-1010-101010101012','dddddd87-0000-0000-0000-000000000001','parent','active');

insert into subscriptions (organization_id, plan_code, status, current_period_end, created_at) values
  ('87101010-1010-1010-1010-101010101011','trial','trialing', now() + interval '3 days', now() - interval '10 days'),
  ('87101010-1010-1010-1010-101010101012','trial','cancelled', now() - interval '30 days', now() - interval '60 days'),
  ('87101010-1010-1010-1010-101010101012','pro','active', now() + interval '90 days', now() - interval '30 days');

update plans set price_monthly = 499 where code = 'pro';

insert into classes (organization_id, name, academic_year) values
  ('87101010-1010-1010-1010-101010101011','Sinif A87','2026-2027');

insert into children (organization_id, first_name, last_name, birth_date, status) values
  ('87101010-1010-1010-1010-101010101011','Cocuk87','Bir','2022-01-01','active');

insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff) values
  ('87101010-1010-1010-1010-101010101011','aaaaaa87-0000-0000-0000-000000000001','subscription.upgrade_requested','organization','87101010-1010-1010-1010-101010101011','{}'::jsonb),
  ('87101010-1010-1010-1010-101010101012','eeeeee87-0000-0000-0000-000000000001','subscription.plan_changed','organization','87101010-1010-1010-1010-101010101012','{"plan_code":"pro"}'::jsonb),
  ('87101010-1010-1010-1010-101010101012','cccccc87-0000-0000-0000-000000000001','child.created','child',null,'{}'::jsonb);

-- Yapı (1-4)
select has_function('public','admin_dashboard_stats', array[]::name[], 'admin_dashboard_stats var');
select has_function('public','admin_get_organization', array['uuid'], 'admin_get_organization var');
select has_function('public','admin_list_org_staff', array['uuid'], 'admin_list_org_staff var');
select has_function('public','admin_list_org_audit', array['uuid','int4'], 'admin_list_org_audit var');

-- yetkisiz — bayraksız owner her 4 RPC'de (5-8)
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa87-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok('select admin_dashboard_stats()', 'P0001', 'yetkisiz', 'stats: bayraksiz yetkisiz');
select throws_ok($q$select admin_get_organization('87101010-1010-1010-1010-101010101011')$q$, 'P0001', 'yetkisiz', 'get_org: bayraksiz yetkisiz');
select throws_ok($q$select * from admin_list_org_staff('87101010-1010-1010-1010-101010101011')$q$, 'P0001', 'yetkisiz', 'staff: bayraksiz yetkisiz');
select throws_ok($q$select * from admin_list_org_audit('87101010-1010-1010-1010-101010101011', 50)$q$, 'P0001', 'yetkisiz', 'audit: bayraksiz yetkisiz');

-- platform admin rolüne geç (dosyanın kalanı)
set local request.jwt.claims to '{"sub":"eeeeee87-0000-0000-0000-000000000001","role":"authenticated"}';

-- dashboard_stats davranışı (9-15). NOT: seed.sql fikstür dışı org/abonelik
-- içerebilir — mutlak eşitlik yerine bu fikstürün ETKİSİ doğrulanır
-- (>= karşılaştırmaları + fikstür org'larının varlığı).
select ok((admin_dashboard_stats()->>'okul_sayisi')::int >= 2, 'stats: okul sayisi fiksturu kapsar');
select ok((admin_dashboard_stats()->>'aktif_abonelik')::int >= 1, 'stats: aktif abonelik >= 1 (B87 pro)');
select ok((admin_dashboard_stats()->>'mrr')::numeric >= 499, 'stats: MRR pro fiyatini kapsar');
select ok((admin_dashboard_stats()->>'talep_30g')::int >= 1, 'stats: 30 gun talep sayaci A87 satirini kapsar');
select ok((admin_dashboard_stats()->'durum_dagilimi'->>'trialing')::int >= 1, 'stats: dagilim trialing >= 1');
select ok((admin_dashboard_stats()->'donusum'->>'ucretliye_gecen')::int >= 1, 'stats: donusum ucretliye gecen >= 1 (B87)');
select ok(
  exists (select 1 from jsonb_array_elements(admin_dashboard_stats()->'yaklasan') e
          where e->>'organization_id' = '87101010-1010-1010-1010-101010101011'),
  'stats: yaklasan listesi A87 trial satirini icerir (3 gun)');

-- get_organization davranışı (16-19)
select is(admin_get_organization('87101010-1010-1010-1010-101010101011')->'kunye'->>'name', 'Okul A87', 'get_org: kunye adi');
select is(admin_get_organization('87101010-1010-1010-1010-101010101011')->'kurucu'->>'email', 'owner-a87@test.local', 'get_org: kurucu e-postasi');
select is((admin_get_organization('87101010-1010-1010-1010-101010101011')->'sayilar'->>'personel')::int, 2, 'get_org: personel sayisi 2 (owner+teacher)');
select is(jsonb_array_length(admin_get_organization('87101010-1010-1010-1010-101010101012')->'abonelik_gecmisi'), 2, 'get_org: B87 abonelik gecmisi 2 satir (cancelled dahil)');

-- list_org_staff davranışı (20-21): parent GELMEZ, sıra owner önce
select results_eq(
  $q$select role from admin_list_org_staff('87101010-1010-1010-1010-101010101012')$q$,
  $q$values ('owner'::text)$q$,
  'staff: B87 yalniz owner (parent listeye girmez)');
select results_eq(
  $q$select role from admin_list_org_staff('87101010-1010-1010-1010-101010101011') order by 1$q$,
  $q$values ('owner'::text),('teacher'::text)$q$,
  'staff: A87 owner+teacher');

-- list_org_audit davranışı (22-23): kapalı katalog — child.created SIZMAZ
select is(
  (select count(*)::int from admin_list_org_audit('87101010-1010-1010-1010-101010101012', 50)
   where action = 'child.created'), 0,
  'audit: kiraci-ici olay (child.created) donmez');
select ok(
  exists (select 1 from admin_list_org_audit('87101010-1010-1010-1010-101010101012', 50)
          where action = 'subscription.plan_changed'), 
  'audit: platform aksiyonu doner');

-- gecersiz_girdi/bulunamadi (24)
select throws_ok($q$select admin_get_organization('00000000-0000-0000-0000-000000000099')$q$, 'P0001', 'bulunamadi', 'get_org: olmayan org bulunamadi');

select * from finish();
rollback;
```

- [x] **Step 3: Testleri koştur**

Repo kökünde: `npx supabase db reset; npx supabase test db`
Beklenen: 87 dosya dahil TÜM dosyalar PASS (87_g35 24/24). Kırmızıysa düzelt, geçmeden ilerleme.

- [x] **Step 4: Commit**

```bash
git add supabase/migrations/20260828100000_g35_platform_panel_okuma_rpc.sql supabase/tests/database/87_g35_platform_panel.sql
git commit -m "feat(platform-panel): 4 okuma RPC'si — dashboard/okul-detay/personel/audit (G35 Gorev 1)"
```

---

### Görev 2: admin_update_plan migration'ı + audit kataloğu + pgTAP

**Files:**
- Modify: `packages/shared/src/audit-actions.ts` (katalog sonuna `'plan.catalog_updated'`)
- Create: `supabase/migrations/20260828110000_g35_admin_update_plan.sql`
- Modify: `supabase/tests/database/87_g35_platform_panel.sql` (plan sayısı + yeni testler)

**Interfaces:**
- Produces: `admin_update_plan(p_code text, p_price_monthly numeric, p_max_children int, p_max_staff int, p_features jsonb) returns void` — hatalar `yetkisiz|gecersiz_girdi|bulunamadi`; başarıda `plan.catalog_updated` audit satırı (organization_id NULL, entity_type 'plan', diff'te code+değerler).

- [x] **Step 1: Kataloğa aksiyonu ekle (ÖNCE katalog — §7.2c)**

`packages/shared/src/audit-actions.ts` dizisinin sonuna (`'prereg.settings_saved',` satırından sonra):

```ts
  // G35 AP1 Görev 2 — admin_update_plan RPC'sinin ürettiği aksiyon
  // (20260828110000_g35_admin_update_plan.sql). Platform-seviyesi işlem:
  // organization_id NULL (member.2fa_recovery_used emsali), entity_type
  // 'plan', entity_id NULL (plans.code text PK — uuid kolona sığmaz, kod
  // diff'te taşınır). Diff fiyat/limit/özellik değerlerini taşır — kişisel
  // veri içermez.
  'plan.catalog_updated',
```

- [x] **Step 2: Migration'ı yaz**

`supabase/migrations/20260828110000_g35_admin_update_plan.sql`:

```sql
-- G35 AP1 Görev 2 — plan kataloğu güncelleme RPC'si (spec K3: fiyat + limit +
-- özellik; plan EKLEME/SİLME YOK, ai_daily_limit bu kapsamda DEĞİL).
-- Kalıp: 20260804130000_platform_admin_rpc.sql (koşulsuz bayrak kapısı).
-- features doğrulaması: kapalı katalog (packages/shared/src/features.ts
-- FEATURE_KEYS ile birebir — admin_set_feature_override'daki AYNI elle-senkron
-- literal disiplin) + her değer boolean.
--
-- Rollback:
--   drop function if exists public.admin_update_plan(text, numeric, int, int, jsonb);

create or replace function public.admin_update_plan(
  p_code text,
  p_price_monthly numeric,
  p_max_children int,
  p_max_staff int,
  p_features jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_val jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_code is null or trim(p_code) = ''
     or p_price_monthly is null or p_price_monthly < 0
     or (p_max_children is not null and p_max_children < 1)
     or (p_max_staff is not null and p_max_staff < 1)
     or p_features is null or jsonb_typeof(p_features) <> 'object'
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapalı katalog: packages/shared/src/features.ts → FEATURE_KEYS AYNEN.
  for v_key, v_val in select key, value from jsonb_each(p_features) loop
    if v_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
       or jsonb_typeof(v_val) <> 'boolean'
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  if not exists (select 1 from plans where code = p_code) then
    raise exception 'bulunamadi';
  end if;

  update plans
  set price_monthly = p_price_monthly,
      max_children = p_max_children,
      max_staff = p_max_staff,
      features = p_features
  where code = p_code;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.catalog_updated', 'plan', null,
          jsonb_build_object('code', p_code, 'price_monthly', p_price_monthly,
                             'max_children', p_max_children, 'max_staff', p_max_staff,
                             'features', p_features));
end;
$$;

revoke execute on function public.admin_update_plan(text, numeric, int, int, jsonb) from public;
grant execute on function public.admin_update_plan(text, numeric, int, int, jsonb) to authenticated, service_role;
```

- [x] **Step 3: pgTAP'ı genişlet**

`87_g35_platform_panel.sql`: `select plan(24);` → `select plan(32);`. Dosyanın "gecersiz_girdi/bulunamadi (24)" bölümünden ÖNCE (platform-admin rolü hâlâ aktifken) ekle:

```sql
-- admin_update_plan (25-31)
select has_function('public','admin_update_plan', array['text','numeric','int4','int4','jsonb'], 'admin_update_plan var');

-- davranış: starter planını güncelle, satırı ve audit'i doğrula
select lives_ok(
  $q$select admin_update_plan('starter', 299, 60, 10, '{"fees": true}'::jsonb)$q$,
  'update_plan: starter guncellenir');

reset role;
select is((select price_monthly from plans where code='starter'), 299::numeric, 'update_plan: fiyat yazildi');
select is((select max_children from plans where code='starter'), 60, 'update_plan: limit yazildi');
select is(
  (select count(*)::int from audit_log
   where action='plan.catalog_updated' and organization_id is null
     and diff->>'code' = 'starter'), 1,
  'update_plan: plan.catalog_updated audit satiri (org NULL)');

set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeee87-0000-0000-0000-000000000001","role":"authenticated"}';

-- doğrulama hataları
select throws_ok(
  $q$select admin_update_plan('starter', 299, 60, 10, '{"bilinmeyen_ozellik": true}'::jsonb)$q$,
  'P0001', 'gecersiz_girdi', 'update_plan: katalog disi ozellik reddedilir');
select throws_ok(
  $q$select admin_update_plan('olmayan-plan', 100, null, null, '{}'::jsonb)$q$,
  'P0001', 'bulunamadi', 'update_plan: olmayan plan bulunamadi');
```

Ayrıca bayraksız-negatif bölümüne (5-8 bloğu) BİR test ekle (`plan(31)` sayımına dahil):

```sql
select throws_ok($q$select admin_update_plan('starter', 100, null, null, '{}'::jsonb)$q$, 'P0001', 'yetkisiz', 'update_plan: bayraksiz yetkisiz');
```

(Toplam: 24 + 8 = 32 — yeni blok 7 test + bayraksız negatif 1. Sayı tutmuyorsa `plan(n)`'i gerçek sayıya sabitle — pgTAP kırmızıda bırakma.)

- [x] **Step 4: Testleri koştur**

`npx supabase db reset; npx supabase test db` — beklenen tümü PASS. Ardından `apps/web` içinde `npm run test -- audit-actions` — katalog tarayıcısı yeni literali görmeli (yeşil).

- [x] **Step 5: Commit**

```bash
git add packages/shared/src/audit-actions.ts supabase/migrations/20260828110000_g35_admin_update_plan.sql supabase/tests/database/87_g35_platform_panel.sql
git commit -m "feat(platform-panel): admin_update_plan RPC + plan.catalog_updated audit (G35 Gorev 2)"
```

---

### Görev 3: platform-admin EF'e 5 yeni action

**Files:**
- Modify: `supabase/functions/platform-admin/index.ts`

**Interfaces:**
- Consumes: Görev 1-2 RPC'leri.
- Produces (Görev 4 api katmanı bunları çağırır): action'lar `dashboard_stats` (parametresiz) · `get_org {organizationId}` · `list_staff {organizationId}` · `list_audit {organizationId, limit?}` · `update_plan {code, priceMonthly, maxChildren, maxStaff, features}`. Dönüşler: `{data: ...}` (okumalar, satırlar camelCase'e map'lenmiş; jsonb dönen iki RPC'de map EF'te yapılır) / `{ok: true}` (update_plan).

- [x] **Step 1: Yeni action bloklarını ekle**

`set_override` bloğundan SONRA, son `return json(400, ...)` satırından ÖNCE (mevcut girinti/kalıp AYNEN — her blokta tip doğrulaması, hata `errorResponse`):

```ts
    if (action === 'dashboard_stats') {
      const { data, error } = await userClient.rpc('admin_dashboard_stats');
      if (error) return errorResponse(error);
      // jsonb → camelCase eşleme EF'te (mapOrgRow emsali — istemci snake_case görmez)
      const d = data as Record<string, unknown>;
      const yaklasan = (d.yaklasan as Array<Record<string, unknown>>).map((r) => ({
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        planCode: r.plan_code,
        subscriptionStatus: r.subscription_status,
        currentPeriodEnd: r.current_period_end,
      }));
      return json(200, {
        data: {
          okulSayisi: d.okul_sayisi,
          aktifAbonelik: d.aktif_abonelik,
          mrr: d.mrr,
          talep30g: d.talep_30g,
          yeniOkul30g: d.yeni_okul_30g,
          durumDagilimi: d.durum_dagilimi,
          donusum: {
            denemeBaslatan: (d.donusum as Record<string, unknown>).deneme_baslatan,
            ucretliyeGecen: (d.donusum as Record<string, unknown>).ucretliye_gecen,
          },
          yaklasan,
        },
      });
    }

    if (action === 'get_org') {
      const { organizationId } = body;
      if (typeof organizationId !== 'string') return json(400, { error: 'gecersiz_girdi' });
      const { data, error } = await userClient.rpc('admin_get_organization', {
        p_organization_id: organizationId,
      });
      if (error) return errorResponse(error);
      const d = data as Record<string, unknown>;
      const kunye = d.kunye as Record<string, unknown>;
      const kurucu = d.kurucu as Record<string, unknown> | null;
      const gecmis = (d.abonelik_gecmisi as Array<Record<string, unknown>>).map((s) => ({
        id: s.id,
        planCode: s.plan_code,
        planName: s.plan_name,
        status: s.status,
        currentPeriodEnd: s.current_period_end,
        createdAt: s.created_at,
        note: s.note,
        featureOverrides: s.feature_overrides,
      }));
      return json(200, {
        data: {
          kunye: { id: kunye.id, name: kunye.name, status: kunye.status, createdAt: kunye.created_at },
          kurucu: kurucu ? { fullName: kurucu.full_name, email: kurucu.email } : null,
          sayilar: d.sayilar,
          abonelikGecmisi: gecmis,
        },
      });
    }

    if (action === 'list_staff') {
      const { organizationId } = body;
      if (typeof organizationId !== 'string') return json(400, { error: 'gecersiz_girdi' });
      const { data, error } = await userClient.rpc('admin_list_org_staff', {
        p_organization_id: organizationId,
      });
      if (error) return errorResponse(error);
      const rows = (data as Array<Record<string, unknown>>).map((r) => ({
        userId: r.user_id,
        fullName: r.full_name,
        email: r.email,
        role: r.role,
        joinedAt: r.joined_at,
      }));
      return json(200, { data: rows });
    }

    if (action === 'list_audit') {
      const { organizationId, limit } = body;
      if (
        typeof organizationId !== 'string' ||
        (limit !== undefined && limit !== null && typeof limit !== 'number')
      ) {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { data, error } = await userClient.rpc('admin_list_org_audit', {
        p_organization_id: organizationId,
        p_limit: limit ?? 50,
      });
      if (error) return errorResponse(error);
      const rows = (data as Array<Record<string, unknown>>).map((r) => ({
        id: r.id,
        action: r.action,
        createdAt: r.created_at,
        diff: r.diff,
        actorEmail: r.actor_email,
      }));
      return json(200, { data: rows });
    }

    if (action === 'update_plan') {
      const { code, priceMonthly, maxChildren, maxStaff, features } = body;
      if (
        typeof code !== 'string' ||
        typeof priceMonthly !== 'number' ||
        (maxChildren !== null && typeof maxChildren !== 'number') ||
        (maxStaff !== null && typeof maxStaff !== 'number') ||
        typeof features !== 'object' || features === null || Array.isArray(features)
      ) {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { error } = await userClient.rpc('admin_update_plan', {
        p_code: code,
        p_price_monthly: priceMonthly,
        p_max_children: maxChildren,
        p_max_staff: maxStaff,
        p_features: features,
      });
      if (error) return errorResponse(error);
      return json(200, { ok: true });
    }
```

Dosya başı yorumuna bir satır ekle: "G35 AP1 — 5 yeni okuma/yazma action'ı (dashboard_stats/get_org/list_staff/list_audit/update_plan), çift-katman bayrak kontrolü değişmedi."

- [x] **Step 2: Yerel doğrulama**

`npx supabase functions serve platform-admin` ile derleme hatası olmadığını gör (Deno check). Hata varsa düzelt.

- [x] **Step 3: Commit**

```bash
git add supabase/functions/platform-admin/index.ts
git commit -m "feat(platform-panel): platform-admin EF'e 5 yeni action (G35 Gorev 3)"
```

---

### Görev 4: Frontend veri katmanı — api.ts + messages.ts + testler

**Files:**
- Modify: `apps/web/src/features/platform-admin/api.ts`
- Modify: `apps/web/src/features/platform-admin/messages.ts`
- Modify: `apps/web/tests/features/platform-admin-messages.test.ts`

**Interfaces:**
- Consumes: Görev 3 EF action'ları.
- Produces (Görev 6-8 ekranları bunları çağırır — imzalar AYNEN):
  - `fetchDashboardStats(): Promise<DashboardStats>` · `fetchOrganizationDetail(organizationId: string): Promise<OrganizationDetail>` · `fetchOrgStaff(organizationId: string): Promise<OrgStaffRow[]>` · `fetchOrgAudit(organizationId: string): Promise<OrgAuditRow[]>` · `fetchAdminPlans(): Promise<AdminPlanRow[]>` · `updatePlan(input: UpdatePlanInput): Promise<void>`
  - `platformAdminKeys`e eklenen anahtarlar: `dashboard()`, `organization(id)`, `staff(id)`, `audit(id)`, `plans()`

- [x] **Step 1: api.ts'e tipleri ve fonksiyonları ekle**

Dosya sonuna (mevcut kalıp AYNEN — EF invoke + `edgeErrorCode`; `fetchAdminPlans` İSTİSNA: `plans` tablosu RLS'i herkese-okunur olduğundan doğrudan tablo SELECT'i, features kolonu dahil):

```ts
// ── G35 AP1 (docs/plans/35-platform-panel-ap1.md) — panel genişlemesi ──

export interface DashboardStats {
  okulSayisi: number;
  aktifAbonelik: number;
  mrr: number;
  talep30g: number;
  yeniOkul30g: number;
  durumDagilimi: Record<'trialing' | 'active' | 'past_due' | 'cancelled' | 'yok', number>;
  donusum: { denemeBaslatan: number; ucretliyeGecen: number };
  yaklasan: Array<{
    organizationId: string;
    organizationName: string;
    planCode: string | null;
    subscriptionStatus: SubscriptionStatus;
    currentPeriodEnd: string;
  }>;
}

export interface SubscriptionHistoryRow {
  id: string;
  planCode: string;
  planName: string;
  status: SubscriptionStatus;
  currentPeriodEnd: string;
  createdAt: string;
  note: string | null;
  featureOverrides: Record<string, unknown>;
}

export interface OrganizationDetail {
  kunye: { id: string; name: string; status: OrganizationStatus; createdAt: string };
  kurucu: { fullName: string | null; email: string } | null;
  sayilar: { cocuk: number; personel: number; veli: number; sinif: number };
  abonelikGecmisi: SubscriptionHistoryRow[];
}

export interface OrgStaffRow {
  userId: string;
  fullName: string | null;
  email: string;
  role: string;
  joinedAt: string;
}

export interface OrgAuditRow {
  id: number;
  action: string;
  createdAt: string;
  diff: Record<string, unknown> | null;
  actorEmail: string | null;
}

export interface AdminPlanRow {
  code: string;
  name: string;
  priceMonthly: number;
  maxChildren: number | null;
  maxStaff: number | null;
  features: Record<string, unknown>;
}

export interface UpdatePlanInput {
  code: string;
  priceMonthly: number;
  maxChildren: number | null;
  maxStaff: number | null;
  features: Record<FeatureKey, boolean>;
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'dashboard_stats' },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: DashboardStats }).data;
}

export async function fetchOrganizationDetail(organizationId: string): Promise<OrganizationDetail> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'get_org', organizationId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: OrganizationDetail }).data;
}

export async function fetchOrgStaff(organizationId: string): Promise<OrgStaffRow[]> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'list_staff', organizationId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: OrgStaffRow[] }).data;
}

export async function fetchOrgAudit(organizationId: string): Promise<OrgAuditRow[]> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'list_audit', organizationId, limit: 50 },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: OrgAuditRow[] }).data;
}

// plans_select RLS'i tüm authenticated'lara açık (is_active şartlı — §6.1
// "platform fiyat listesi, kiracı verisi değil"); features kolonu dahil
// doğrudan SELECT. EF'e gitmeye gerek yok — features/subscription/api.ts'teki
// fetchPlans'in DAR projeksiyonundan farkı: features kolonu + yönetim ekranı.
export async function fetchAdminPlans(): Promise<AdminPlanRow[]> {
  const { data, error } = await supabase
    .from('plans')
    .select('code, name, price_monthly, max_children, max_staff, features')
    .order('price_monthly', { ascending: true });
  if (error) throw new Error('bilinmeyen');
  return (data ?? []).map((row) => ({
    code: row.code as string,
    name: row.name as string,
    priceMonthly: Number(row.price_monthly),
    maxChildren: row.max_children as number | null,
    maxStaff: row.max_staff as number | null,
    features: (row.features ?? {}) as Record<string, unknown>,
  }));
}

export async function updatePlan(input: UpdatePlanInput): Promise<void> {
  const { error } = await supabase.functions.invoke('platform-admin', {
    body: {
      action: 'update_plan',
      code: input.code,
      priceMonthly: input.priceMonthly,
      maxChildren: input.maxChildren,
      maxStaff: input.maxStaff,
      features: input.features,
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}
```

`platformAdminKeys` nesnesini şu hale genişlet:

```ts
export const platformAdminKeys = {
  organizations: () => ['platform-admin', 'organizations'] as const,
  dashboard: () => ['platform-admin', 'dashboard'] as const,
  organization: (id: string) => ['platform-admin', 'organization', id] as const,
  staff: (id: string) => ['platform-admin', 'staff', id] as const,
  audit: (id: string) => ['platform-admin', 'audit', id] as const,
  plans: () => ['platform-admin', 'plans'] as const,
};
```

- [x] **Step 2: messages.ts'e yeni sözlükleri ekle**

`PLATFORM_ADMIN_METIN` nesnesine (mevcut anahtarlar DEĞİŞMEZ) şu blokları ekle:

```ts
  kabuk: {
    genelBakis: 'Genel Bakış',
    okullar: 'Okullar',
    planlar: 'Planlar',
    kimlikPili: 'Platform Yönetimi',
    menuAc: 'Menüyü aç',
  },
  dashboard: {
    baslik: 'Genel Bakış',
    stat: {
      okulSayisi: 'Toplam Okul',
      aktifAbonelik: 'Aktif Abonelik',
      mrr: 'Aylık Tahmini Gelir',
      talep30g: 'Son 30 Gün Yükseltme Talebi',
    },
    talepIpucu: 'Denetim kayıtlarından türetilir; işlendi bilgisi tutmaz.',
    yaklasan: {
      baslik: 'Süresi Yaklaşanlar (7 gün)',
      bos: 'Önümüzdeki 7 günde süresi dolan abonelik yok.',
      uzat: 'Uzat',
      satirEtiketi: (okul: string) => `${okul} aboneliğini uzat`,
    },
    dagilim: {
      baslik: 'Abonelik Durum Dağılımı',
      yok: 'Aboneliksiz',
    },
    buyume: {
      baslik: 'Büyüme',
      yeniOkul: 'Son 30 gün yeni okul',
      donusum: 'Deneme → ücretli dönüşüm',
      donusumDegeri: (gecen: number, baslayan: number) =>
        baslayan === 0 ? '—' : `${gecen}/${baslayan}`,
    },
    hata: {
      baslik: 'Genel bakış yüklenemedi',
      aciklama: 'Bağlantıda bir sorun oldu.',
      tekrarDene: 'Tekrar dene',
    },
  },
  detay: {
    geriDon: 'Okul listesine dön',
    sekmeler: {
      ozet: 'Özet',
      abonelik: 'Abonelik',
      personel: 'Personel',
      islemGecmisi: 'İşlem Geçmişi',
    },
    kunye: {
      kayitTarihi: 'Kayıt Tarihi',
      kurucu: 'Kurucu',
      kurucuYok: 'Aktif kurucu üyelik yok',
    },
    sayilar: {
      cocuk: 'Öğrenci',
      personel: 'Personel',
      veli: 'Veli',
      sinif: 'Sınıf',
      limitDoluluk: (kullanilan: number, limit: number | null) =>
        limit === null ? `${kullanilan} / Sınırsız` : `${kullanilan} / ${limit}`,
    },
    abonelikGecmisi: {
      baslik: 'Abonelik Geçmişi',
      kolonlar: { plan: 'Plan', durum: 'Durum', bitis: 'Bitiş', baslangic: 'Başlangıç', not: 'Not' },
      notYok: '—',
      bos: 'Abonelik kaydı yok.',
    },
    personel: {
      kolonlar: { ad: 'Ad Soyad', rol: 'Rol', eposta: 'E-posta', katilim: 'Katılım' },
      adYok: '—',
      bos: 'Aktif personel yok.',
    },
    islemGecmisi: {
      kolonlar: { islem: 'İşlem', tarih: 'Tarih', yapan: 'Yapan' },
      bos: 'Bu okula yapılmış platform işlemi yok.',
      aksiyonEtiketi: {
        'subscription.extended': 'Abonelik uzatıldı',
        'subscription.plan_changed': 'Paket değiştirildi',
        'org.suspended': 'Askıya alındı',
        'org.reactivated': 'Aktifleştirildi',
        'feature.override_changed': 'Özellik ayrıcalığı değişti',
        'subscription.upgrade_requested': 'Yükseltme talebi geldi',
      } as Record<string, string>,
    },
    hata: {
      baslik: 'Okul bilgisi yüklenemedi',
      aciklama: 'Bağlantıda bir sorun oldu.',
      tekrarDene: 'Tekrar dene',
    },
  },
  planlar: {
    baslik: 'Planlar',
    kart: {
      fiyat: (fiyat: string) => `${fiyat} / ay`,
      cocukLimiti: 'Öğrenci limiti',
      personelLimiti: 'Personel limiti',
      sinirsiz: 'Sınırsız',
      ozellikler: 'Özellikler',
      duzenle: 'Düzenle',
      duzenleEtiketi: (plan: string) => `${plan} planını düzenle`,
    },
    duzenleDialog: {
      baslik: (plan: string) => `${plan} Planını Düzenle`,
      aciklama: 'Bu değişiklik bu plandaki TÜM okulları etkiler.',
      alanlar: {
        fiyat: { etiket: 'Aylık Fiyat (₺)' },
        cocuk: { etiket: 'Öğrenci Limiti (boş = sınırsız)' },
        personel: { etiket: 'Personel Limiti (boş = sınırsız)' },
      },
      kaydet: 'Kaydet',
      basarili: 'Plan güncellendi.',
    },
    kaydetOnay: {
      baslik: 'Plan değişikliğini onayla',
      aciklama: (plan: string) =>
        `${plan} planındaki değişiklik bu planı kullanan tüm okulları anında etkiler. Emin misin?`,
      onayla: 'Kaydet',
    },
    hata: {
      baslik: 'Planlar yüklenemedi',
      aciklama: 'Bağlantıda bir sorun oldu.',
      tekrarDene: 'Tekrar dene',
    },
  },
```

NOT: `ozelliklerSheet.ozellikEtiket` haritası (fees→'Aidat Takibi' vb.) plan düzenleme diyaloğunda YENİDEN KULLANILIR — kopyalanmaz.

- [x] **Step 3: messages testlerini genişlet**

`apps/web/tests/features/platform-admin-messages.test.ts` — mevcut kalıpla (sözlük anahtarlarının varlığı + `mapPlatformAdminError` eşlemeleri zaten test ediliyor) şu iddiaları ekle:

```ts
describe('PLATFORM_ADMIN_METIN — G35 panel genişlemesi', () => {
  it('kabuk/dashboard/detay/planlar sözlükleri tanımlı', () => {
    expect(PLATFORM_ADMIN_METIN.kabuk.genelBakis).toBeTruthy();
    expect(PLATFORM_ADMIN_METIN.dashboard.stat.mrr).toBeTruthy();
    expect(PLATFORM_ADMIN_METIN.detay.sekmeler.islemGecmisi).toBeTruthy();
    expect(PLATFORM_ADMIN_METIN.planlar.kaydetOnay.baslik).toBeTruthy();
  });
  it('işlem geçmişi aksiyon etiketleri RPC kataloğunu kapsar', () => {
    for (const aksiyon of [
      'subscription.extended', 'subscription.plan_changed', 'org.suspended',
      'org.reactivated', 'feature.override_changed', 'subscription.upgrade_requested',
    ]) {
      expect(PLATFORM_ADMIN_METIN.detay.islemGecmisi.aksiyonEtiketi[aksiyon]).toBeTruthy();
    }
  });
  it('dönüşüm değeri sıfır bölmeyi tire ile karşılar', () => {
    expect(PLATFORM_ADMIN_METIN.dashboard.buyume.donusumDegeri(0, 0)).toBe('—');
    expect(PLATFORM_ADMIN_METIN.dashboard.buyume.donusumDegeri(3, 10)).toBe('3/10');
  });
});
```

- [x] **Step 4: Koştur**

`apps/web` içinde: `npm run test -- platform-admin-messages` → PASS. `npm run typecheck` → 0 hata.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/features/platform-admin/api.ts apps/web/src/features/platform-admin/messages.ts apps/web/tests/features/platform-admin-messages.test.ts
git commit -m "feat(platform-panel): api katmani 6 yeni fonksiyon + panel sozlukleri (G35 Gorev 4)"
```

---

### Görev 5: AdminShell kabuğu + rota yeniden yapılanması

**Files:**
- Create: `apps/web/src/components/layout/admin-shell.tsx`
- Move: `apps/web/src/routes/admin/organizations.tsx` → `apps/web/src/routes/admin/organizations/index.tsx` (git mv, sonra düzenle)
- Modify: `apps/web/src/routes/router.tsx`
- Modify: `apps/web/tests/routes/admin-organizations.test.tsx`
- Create: `apps/web/tests/components/admin-shell.test.tsx`

**Interfaces:**
- Consumes: `PLATFORM_ADMIN_METIN.kabuk` (Görev 4), `signOut` (features/auth/api), ui bileşenleri.
- Produces: `AdminShell` adlandırılmış export — `/admin` ağacının layout'u (Outlet + Toaster + TooltipProvider mount'ları BURADA; alt sayfalar artık Toaster/topbar TAŞIMAZ). Nav bu görevde YALNIZ "Okullar" (Genel Bakış Görev 6'da, Planlar Görev 8'de eklenir — ölü link bırakılmaz).

- [x] **Step 1: Kırmızı test — admin-shell.test.tsx**

```tsx
// apps/web/tests/components/admin-shell.test.tsx
// AdminShell (G35 Görev 5): marka + mor kimlik pili + nav + çıkış akışı.
// Kalıp: admin-organizations.test.tsx (createMemoryRouter + mock signOut).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';

vi.mock('../../src/features/auth/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/auth/api')>();
  return { ...actual, signOut: vi.fn() };
});

import { signOut } from '../../src/features/auth/api';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import { AdminShell } from '../../src/components/layout/admin-shell';

const mockedSignOut = vi.mocked(signOut);

function renderShell(initialPath = '/admin/organizations') {
  const router = createMemoryRouter(
    [
      {
        element: <AdminShell />,
        children: [{ path: '/admin/organizations', element: <div>Okul listesi içeriği</div> }],
      },
      { path: '/login', element: <div>Giriş sayfası</div> },
    ],
    { initialEntries: [initialPath] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('AdminShell', () => {
  it('kimlik pilini ve nav öğesini gösterir, içerik Outlet üzerinden gelir', () => {
    renderShell();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kabuk.kimlikPili)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.okullar })).toBeInTheDocument();
    expect(screen.getByText('Okul listesi içeriği')).toBeInTheDocument();
  });

  it('aktif nav öğesi aria-current taşır', () => {
    renderShell();
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.okullar })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('çıkış: signOut çağrılır ve /login sayfasına gider', async () => {
    mockedSignOut.mockResolvedValue(undefined as never);
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.cikisYap }));
    await waitFor(() => expect(mockedSignOut).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Giriş sayfası')).toBeInTheDocument();
  });
});
```

Koştur: `npm run test -- admin-shell` → FAIL (`admin-shell` modülü yok). Beklenen.

- [x] **Step 2: AdminShell'i yaz**

`apps/web/src/components/layout/admin-shell.tsx`:

```tsx
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Menu, School } from 'lucide-react';
import { TooltipProvider } from '../ui/tooltip';
import { Toaster, toast } from '../ui/toast';
import { Button } from '../ui/button';
import { Sheet, SheetContent, SheetTrigger } from '../ui/sheet';
import { ThemeToggle } from './theme-toggle';
import { cn } from '../../lib/cn';
import { URUN_ADI } from '../../lib/brand';
import { Logo } from '../brand/Logo';
import { signOut } from '../../features/auth/api';
import { PLATFORM_ADMIN_METIN } from '../../features/platform-admin/messages';

// G35 AP1 Görev 5 (docs/plans/35-platform-panel-ap1.md, spec K5) — /admin
// ağacının AYRI kabuğu. Okul AppShell'ine SIFIR dokunuş: org-bağımlı hiçbir
// parça (TrialBanner/NotificationBell/useOrganization) burada YOK — platform
// admin org'suz olabilir. Görsel kimlik (spec §4): aynı token sistemi; ayrışma
// topbar'daki accent-purple "Platform Yönetimi" kimlik pilinden gelir (kimlik
// = accent pill, semantic tone DEĞİL — §9.4). Sidebar okul kabuğuyla AYNI
// bg-sidebar token ailesini kullanır (kontrast kanıtları hazır — yeni token
// açılmaz); menü aktif zemini de aynı bg-sidebar-item-active. BİLİNÇLİ SAPMA
// (spec §4'ün "menü aktif durumu mor" cümlesinden): koyu sidebar zemininde
// accent-purple kontrast ölçümsüz kullanılamazdı — sükûnet ilkesi gereği mor
// yalnız açık-zeminli topbar pilinde yaşar; rapora işlenir.
//
// Toaster/TooltipProvider TEK mount BURADA (AppShell emsali) — /admin alt
// sayfaları artık kendi Toaster'ını TAŞIMAZ.
//
// Nav listesi görevlerle büyür: Görev 5'te yalnız Okullar; Genel Bakış Görev
// 6'da, Planlar Görev 8'de eklenir (ölü link yasağı).

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof School;
  end?: boolean;
}

const NAV_OGELERI: AdminNavItem[] = [
  { to: '/admin/organizations', label: PLATFORM_ADMIN_METIN.kabuk.okullar, icon: School },
];

const ODAK_HALKASI =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground';
const NAV_ITEM_BASE =
  'flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-caption font-semibold transition-colors md:min-h-0 ' +
  ODAK_HALKASI;

function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  return (
    <ul className="flex flex-col gap-1">
      {NAV_OGELERI.map((item) => {
        const aktif = item.end
          ? location.pathname === item.to
          : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              onClick={onNavigate}
              aria-current={aktif ? 'page' : undefined}
              className={cn(
                NAV_ITEM_BASE,
                aktif
                  ? 'bg-sidebar-item-active text-sidebar-foreground shadow-xs'
                  : 'text-sidebar-foreground hover:bg-sidebar-hover',
              )}
            >
              <item.icon aria-hidden className="size-4 shrink-0" />
              {item.label}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}

function AdminSidebarIcerik({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav
      aria-label={PLATFORM_ADMIN_METIN.kabuk.kimlikPili}
      className="flex h-full w-60 flex-col justify-between bg-sidebar text-sidebar-foreground"
    >
      <div>
        <div className="flex items-center gap-3 border-b border-sidebar-foreground/20 p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-natural-surface-raised p-0.5">
            <Logo size={28} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-caption font-semibold uppercase tracking-widest">{URUN_ADI}</p>
            <p className="mt-0.5 truncate font-mono text-caption text-sidebar-foreground">
              {PLATFORM_ADMIN_METIN.kabuk.kimlikPili}
            </p>
          </div>
        </div>
        <div className="p-4">
          <AdminNav onNavigate={onNavigate} />
        </div>
      </div>
      <div className="border-t border-sidebar-foreground/20 p-4">
        <ThemeToggle />
      </div>
    </nav>
  );
}

export function AdminShell() {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [mobilMenuAcik, setMobilMenuAcik] = useState(false);

  const cikisYap = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      toast.error(PLATFORM_ADMIN_METIN.hatalar.bilinmeyen);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="flex min-h-dvh bg-natural-surface">
        <aside className="hidden shrink-0 md:block">
          <AdminSidebarIcerik />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between border-b border-natural-border-subtle bg-natural-surface-raised px-4 md:px-6">
            <div className="flex items-center gap-3">
              <Sheet open={mobilMenuAcik} onOpenChange={setMobilMenuAcik}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="md"
                    className="md:hidden"
                    aria-label={PLATFORM_ADMIN_METIN.kabuk.menuAc}
                  >
                    <Menu aria-hidden className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-60 p-0">
                  <AdminSidebarIcerik onNavigate={() => setMobilMenuAcik(false)} />
                </SheetContent>
              </Sheet>
              {/* İmza öğesi (spec §4): mor kimlik pili — kimlik = accent, §9.4 */}
              <span className="rounded-full bg-accent-purple-bg px-3 py-1 text-caption font-semibold text-accent-purple">
                {PLATFORM_ADMIN_METIN.kabuk.kimlikPili}
              </span>
            </div>
            <Button variant="ghost" loading={signingOut} onClick={() => void cikisYap()}>
              {PLATFORM_ADMIN_METIN.cikisYap}
            </Button>
          </header>
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
        <Toaster />
      </div>
    </TooltipProvider>
  );
}
```

NOT: `Sheet`/`SheetContent`/`SheetTrigger` import adlarını `components/ui/sheet.tsx`'in gerçek export'larıyla eşleştir (topbar.tsx'in kullanımına bak — kalıp oradan birebir).

- [x] **Step 3: organizations.tsx'i taşı ve sadeleştir**

```bash
git mv apps/web/src/routes/admin/organizations.tsx apps/web/src/routes/admin/organizations/index.tsx
```

Düzenlemeler (`organizations/index.tsx`):
1. Göreli import derinliği bir artar: `../../components/ui/...` → `../../../components/ui/...` (TÜM importlar).
2. Kabuk artık AdminShell'de — şunları SİL: `signOut` import'u + `cikisYap`/`signingOut` state'i, `<header>...</header>` bloğu, `Toaster` import'u ve `<Toaster />` mount'u, en dıştaki `flex min-h-dvh flex-col bg-natural-surface` sarmalayıcısını `<main ...>` yerine düz `<div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">` kökü olacak şekilde sadeleştir (`<main>` artık AdminShell'de).
3. `messages.ts`'teki `markaAdi`/`cikisYap` anahtarları KALIR (AdminShell tüketiyor).
4. Dosya başı yorumuna G35 revizyon notu: "kabuk AdminShell'e taşındı (Görev 5); bu dosya yalnız liste içeriği".

- [x] **Step 4: router.tsx'i güncelle**

1. Lazy tanımlar bölümüne ekle + mevcut satırı güncelle:

```ts
const AdminShell = lazy(() => import('../components/layout/admin-shell').then((m) => ({ default: m.AdminShell })));
const AdminOrganizationsPage = lazy(() => import('./admin/organizations/index'));
```

2. `RequirePlatformAdmin` dalını şu yapıya çevir (yorumlar güncellenir — mimari gerekçe AYNI kalır):

```tsx
          {
            element: <RequirePlatformAdmin />,
            children: [
              {
                // G35 Görev 5 — /admin ağacının kabuğu (AdminShell, ayrı lazy
                // chunk). Guard'lar kabuğun DIŞINDA (AppShell kalıbı AYNEN).
                element: suspended(<AdminShell />),
                children: [
                  // Geçici: /admin index'i Görev 6'da dashboard'a bağlanır.
                  { path: '/admin', element: <Navigate to="/admin/organizations" replace /> },
                  { path: '/admin/organizations', element: suspended(<AdminOrganizationsPage />) },
                ],
              },
            ],
          },
```

- [x] **Step 5: admin-organizations.test.tsx'i uyarla**

1. Import yolu: `../../src/routes/admin/organizations` → `../../src/routes/admin/organizations/index`.
2. Kabuğa taşınan davranışların testlerini SİL: çıkış/`signOut` testleri + `markaAdi` görünürlük iddiaları (artık admin-shell.test.tsx'te). `vi.mock('../../src/features/auth/api', ...)` bloğu ve `mockedSignOut` bu dosyadan kalkar.
3. Kalan tüm testler (4 durum + diyalog akışları) DEĞİŞMEZ.

- [x] **Step 6: Koştur**

`npm run test -- admin-shell admin-organizations` → PASS. `npm run typecheck` → 0. `npm run build; npm run check:bundle` → entry bütçesi İHLALSİZ (AdminShell ayrı chunk — entry'ye girmediğini rapordan doğrula).

- [x] **Step 7: Commit**

```bash
git add -A apps/web/src/components/layout/admin-shell.tsx apps/web/src/routes/admin apps/web/src/routes/router.tsx apps/web/tests/routes/admin-organizations.test.tsx apps/web/tests/components/admin-shell.test.tsx
git commit -m "feat(platform-panel): AdminShell kabugu + /admin rota agaci yeniden yapilandi (G35 Gorev 5)"
```

---

### Görev 6: Genel Bakış (dashboard) ekranı

**Files:**
- Create: `apps/web/src/routes/admin/index.tsx`
- Modify: `apps/web/src/routes/router.tsx` (geçici Navigate → dashboard; lazy tanım)
- Modify: `apps/web/src/components/layout/admin-shell.tsx` (nav'a Genel Bakış)
- Create: `apps/web/tests/routes/admin-dashboard.test.tsx`

**Interfaces:**
- Consumes: `fetchDashboardStats` + `platformAdminKeys.dashboard()` (Görev 4), `ExtendSubscriptionDialog` (mevcut — `target: AdminOrganizationRow | null` + `onOpenChange` sözleşmesi), `Stat` (`label/value/hint/tone`), `PLATFORM_ADMIN_METIN.dashboard`.

- [x] **Step 1: Kırmızı test — admin-dashboard.test.tsx**

Kalıp admin-organizations.test.tsx AYNEN (mock `fetchDashboardStats`; dört durum "yetkisiz"siz — guard gerekçesi aynı):

```tsx
// apps/web/tests/routes/admin-dashboard.test.tsx — /admin Genel Bakış (G35 Görev 6).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { DashboardStats } from '../../src/features/platform-admin/api';

vi.mock('../../src/features/platform-admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/platform-admin/api')>();
  return { ...actual, fetchDashboardStats: vi.fn(), fetchAdminOrganizations: vi.fn(), extendSubscription: vi.fn() };
});

import { fetchDashboardStats, fetchAdminOrganizations } from '../../src/features/platform-admin/api';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import AdminDashboardPage from '../../src/routes/admin/index';

const mockedStats = vi.mocked(fetchDashboardStats);
const mockedList = vi.mocked(fetchAdminOrganizations);

function stats(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    okulSayisi: 12,
    aktifAbonelik: 8,
    mrr: 3992,
    talep30g: 2,
    yeniOkul30g: 3,
    durumDagilimi: { trialing: 3, active: 8, past_due: 1, cancelled: 0, yok: 0 },
    donusum: { denemeBaslatan: 10, ucretliyeGecen: 6 },
    yaklasan: [
      {
        organizationId: 'org-1',
        organizationName: 'Yıldız Anaokulu',
        planCode: 'trial',
        subscriptionStatus: 'trialing',
        currentPeriodEnd: '2026-08-27T00:00:00Z',
      },
    ],
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/admin', element: <AdminDashboardPage /> },
      { path: '/admin/organizations/:id', element: <div>Okul detayı</div> },
    ],
    { initialEntries: ['/admin'] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedList.mockResolvedValue([]);
});

describe('AdminDashboardPage', () => {
  it('yükleniyor: iskelet var, stat kartları yok', () => {
    mockedStats.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText(PLATFORM_ADMIN_METIN.dashboard.stat.okulSayisi)).not.toBeInTheDocument();
  });

  it('hata: başlık + tekrar dene', async () => {
    mockedStats.mockRejectedValue(new Error('bilinmeyen'));
    renderPage();
    expect(await screen.findByText(PLATFORM_ADMIN_METIN.dashboard.hata.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.dashboard.hata.tekrarDene })).toBeInTheDocument();
  });

  it('içerik: 4 stat + yaklaşan satırı + dağılım + büyüme', async () => {
    mockedStats.mockResolvedValue(stats());
    renderPage();
    expect(await screen.findByText(PLATFORM_ADMIN_METIN.dashboard.stat.okulSayisi)).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.dashboard.dagilim.baslik)).toBeInTheDocument();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.dashboard.buyume.donusumDegeri(6, 10))).toBeInTheDocument();
  });

  it('boş yaklaşan listesi: boş metni görünür', async () => {
    mockedStats.mockResolvedValue(stats({ yaklasan: [] }));
    renderPage();
    expect(await screen.findByText(PLATFORM_ADMIN_METIN.dashboard.yaklasan.bos)).toBeInTheDocument();
  });
});
```

Koştur → FAIL (modül yok). Beklenen.

- [x] **Step 2: Ekranı yaz**

`apps/web/src/routes/admin/index.tsx`:

```tsx
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { EmptyState } from '../../components/ui/empty-state';
import { PageHeader } from '../../components/ui/page-header';
import { Skeleton } from '../../components/ui/skeleton';
import { Stat } from '../../components/ui/stat';
import { Badge } from '../../components/ui/badge';
import {
  platformAdminKeys,
  fetchDashboardStats,
  fetchAdminOrganizations,
  type AdminOrganizationRow,
} from '../../features/platform-admin/api';
import { PLATFORM_ADMIN_METIN } from '../../features/platform-admin/messages';
import { ExtendSubscriptionDialog } from '../../features/platform-admin/components/manage-org-dialogs';
import { formatAbonelikBitisi } from '../../features/subscription/messages';

// routes/admin/index.tsx — G35 Görev 6 (docs/plans/35-platform-panel-ap1.md,
// spec §6): Genel Bakış. Tek EF çağrısı (admin_dashboard_stats). Hızlı "Uzat"
// mevcut ExtendSubscriptionDialog'u yeniden kullanır — diyaloğun target
// sözleşmesi AdminOrganizationRow olduğundan liste sorgusu (cache'te varsa
// bedava) yalnız hedef satırı bulmak için okunur. Dağılım çubukları token-
// tabanlı (recharts BİLEREK kullanılmadı — spec §6 "yeni grafik kütüphanesi
// yok, basit yatay çubuk"); genişlik yüzdesi dinamik inline style (rastgele
// ölçü CLASS'ı değildir — design-guard class tarar).

const M = PLATFORM_ADMIN_METIN.dashboard;

const DAGILIM_SIRASI = [
  { anahtar: 'active', etiket: PLATFORM_ADMIN_METIN.abonelikDurumEtiketi.active, renk: 'bg-semantic-success' },
  { anahtar: 'trialing', etiket: PLATFORM_ADMIN_METIN.abonelikDurumEtiketi.trialing, renk: 'bg-semantic-info' },
  { anahtar: 'past_due', etiket: PLATFORM_ADMIN_METIN.abonelikDurumEtiketi.past_due, renk: 'bg-semantic-danger' },
  { anahtar: 'cancelled', etiket: PLATFORM_ADMIN_METIN.abonelikDurumEtiketi.cancelled, renk: 'bg-semantic-neutral' },
  { anahtar: 'yok', etiket: M.dagilim.yok, renk: 'bg-natural-border' },
] as const;

// Not: TRY biçimleme — depo yereli tr-TR (turkce-yerel bekçisi gösterim
// yollarını kapsar). Kuruşsuz tam sayı gösterimi yeterli.
const paraBicimle = (deger: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(deger);

export default function AdminDashboardPage() {
  const statsQuery = useQuery({ queryKey: platformAdminKeys.dashboard(), queryFn: fetchDashboardStats });
  const listQuery = useQuery({
    queryKey: platformAdminKeys.organizations(),
    queryFn: fetchAdminOrganizations,
  });
  const [extendTargetId, setExtendTargetId] = useState<string | null>(null);
  const extendTarget: AdminOrganizationRow | null =
    (listQuery.data ?? []).find((org) => org.organizationId === extendTargetId) ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      <PageHeader title={M.baslik} />

      {statsQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : statsQuery.isError ? (
        <EmptyState
          title={M.hata.baslik}
          description={M.hata.aciklama}
          action={<Button onClick={() => void statsQuery.refetch()}>{M.hata.tekrarDene}</Button>}
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Stat label={M.stat.okulSayisi} value={statsQuery.data.okulSayisi} />
            <Stat label={M.stat.aktifAbonelik} value={statsQuery.data.aktifAbonelik} tone="success" />
            <Stat label={M.stat.mrr} value={paraBicimle(statsQuery.data.mrr)} />
            <Stat
              label={M.stat.talep30g}
              value={statsQuery.data.talep30g}
              tone={statsQuery.data.talep30g > 0 ? 'warning' : 'default'}
              hint={M.talepIpucu}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{M.yaklasan.baslik}</CardTitle>
              </CardHeader>
              <CardContent>
                {statsQuery.data.yaklasan.length === 0 ? (
                  <p className="text-body text-natural-text-muted">{M.yaklasan.bos}</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {statsQuery.data.yaklasan.map((satir) => (
                      <li
                        key={satir.organizationId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-natural-border-subtle px-3 py-2"
                      >
                        <div className="min-w-0">
                          <Link
                            to={`/admin/organizations/${satir.organizationId}`}
                            className="text-body font-semibold text-natural-text hover:underline"
                          >
                            {satir.organizationName}
                          </Link>
                          <p className="text-caption text-natural-text-muted">
                            {formatAbonelikBitisi(satir.currentPeriodEnd)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={satir.subscriptionStatus === 'past_due' ? 'danger' : 'info'}>
                            {PLATFORM_ADMIN_METIN.abonelikDurumEtiketi[satir.subscriptionStatus]}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={M.yaklasan.satirEtiketi(satir.organizationName)}
                            onClick={() => setExtendTargetId(satir.organizationId)}
                          >
                            {M.yaklasan.uzat}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div className="flex flex-col gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>{M.dagilim.baslik}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {DAGILIM_SIRASI.map(({ anahtar, etiket, renk }) => {
                    const deger = statsQuery.data.durumDagilimi[anahtar];
                    const yuzde =
                      statsQuery.data.okulSayisi === 0 ? 0 : Math.round((deger / statsQuery.data.okulSayisi) * 100);
                    return (
                      <div key={anahtar} className="flex items-center gap-3">
                        <span className="w-28 shrink-0 text-caption text-natural-text-secondary">{etiket}</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-natural-surface">
                          <span className={`block h-full ${renk}`} style={{ width: `${yuzde}%` }} />
                        </span>
                        <span className="w-8 shrink-0 text-right text-caption tabular-mono text-natural-text">
                          {deger}
                        </span>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{M.buyume.baslik}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-body text-natural-text-secondary">{M.buyume.yeniOkul}</span>
                    <span className="text-body font-semibold tabular-mono text-natural-text">
                      {statsQuery.data.yeniOkul30g}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-body text-natural-text-secondary">{M.buyume.donusum}</span>
                    <span className="text-body font-semibold tabular-mono text-natural-text">
                      {M.buyume.donusumDegeri(
                        statsQuery.data.donusum.ucretliyeGecen,
                        statsQuery.data.donusum.denemeBaslatan,
                      )}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}

      <ExtendSubscriptionDialog
        target={extendTarget}
        onOpenChange={(open) => {
          if (!open) setExtendTargetId(null);
        }}
      />
    </div>
  );
}
```

NOT: `Card`/`CardHeader`/`CardTitle`/`CardContent` ve `PageHeader`/`Button` prop adlarını gerçek bileşen imzalarıyla eşleştir (`components/ui/card.tsx`, `page-header.tsx`, `button.tsx` — varyant/size adları oradan). `ExtendSubscriptionDialog`'un `onSuccess` sonrası invalidate ettiği anahtar listesine `platformAdminKeys.dashboard()` eklenmesi gerekiyorsa `manage-org-dialogs.tsx`'te İLGİLİ mutasyonun `onSuccess`'ine ekle (yalnız o — kapsam dışına taşma).

- [x] **Step 3: Router + nav bağla**

router.tsx: `const AdminDashboardPage = lazy(() => import('./admin/index'));` ekle; `{ path: '/admin', element: <Navigate ... /> }` satırını `{ path: '/admin', element: suspended(<AdminDashboardPage />) }` ile değiştir.
admin-shell.tsx `NAV_OGELERI` başına ekle: `{ to: '/admin', label: PLATFORM_ADMIN_METIN.kabuk.genelBakis, icon: LayoutDashboard, end: true }` (lucide `LayoutDashboard` import'uyla).

- [x] **Step 4: Koştur + Commit**

`npm run test -- admin-dashboard admin-shell` → PASS; `npm run typecheck` → 0.

```bash
git add apps/web/src/routes/admin/index.tsx apps/web/src/routes/router.tsx apps/web/src/components/layout/admin-shell.tsx apps/web/tests/routes/admin-dashboard.test.tsx apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx
git commit -m "feat(platform-panel): Genel Bakis dashboard ekrani (G35 Gorev 6)"
```

---

### Görev 7: Okul detay ekranı (4 sekme)

**Files:**
- Create: `apps/web/src/routes/admin/organizations/detail.tsx`
- Modify: `apps/web/src/routes/admin/organizations/index.tsx` (satırdan detaya link)
- Modify: `apps/web/src/routes/router.tsx`
- Create: `apps/web/tests/routes/admin-org-detail.test.tsx`

**Interfaces:**
- Consumes: `fetchOrganizationDetail/fetchOrgStaff/fetchOrgAudit` + anahtarlar (Görev 4); mevcut diyaloglar (`ExtendSubscriptionDialog`, `ChangePlanDialog`, `FeatureOverrideSheet`, `ConfirmDialog` durum akışı) — hepsi `AdminOrganizationRow` target'ı ister: detay sayfası liste sorgusundan (`platformAdminKeys.organizations()`) kendi satırını bulur (dashboard'daki AYNI adaptör yaklaşımı).
- Produces: `/admin/organizations/:id` rotası.

- [x] **Step 1: Kırmızı test**

`apps/web/tests/routes/admin-org-detail.test.tsx` — kalıp admin-dashboard.test.tsx AYNEN. Mock: `fetchOrganizationDetail`, `fetchOrgStaff`, `fetchOrgAudit`, `fetchAdminOrganizations` (+ diyalog mutasyonları). Rota `/admin/organizations/org-1`, `useParams` gerçek router'dan gelir. Asgari kapsam:

```tsx
// Fikstür örnekleri:
const detay: OrganizationDetail = {
  kunye: { id: 'org-1', name: 'Yıldız Anaokulu', status: 'active', createdAt: '2026-06-01T00:00:00Z' },
  kurucu: { fullName: 'Ayşe Yılmaz', email: 'ayse@okul.test' },
  sayilar: { cocuk: 12, personel: 3, veli: 20, sinif: 2 },
  abonelikGecmisi: [
    { id: 's2', planCode: 'pro', planName: 'Pro', status: 'active', currentPeriodEnd: '2026-12-31T00:00:00Z', createdAt: '2026-07-01T00:00:00Z', note: '1 Temmuz havale', featureOverrides: {} },
    { id: 's1', planCode: 'trial', planName: 'Deneme', status: 'cancelled', currentPeriodEnd: '2026-06-15T00:00:00Z', createdAt: '2026-06-01T00:00:00Z', note: null, featureOverrides: {} },
  ],
};
```

Testler: (1) yükleniyor iskelet; (2) hata + tekrar dene; (3) özet sekmesi: okul adı `heading`, kurucu adı+e-posta, 4 sayı görünür; (4) Abonelik sekmesine tıkla → 2 geçmiş satırı + not metni; (5) Personel sekmesi → `fetchOrgStaff` fikstürünün adı/rolü görünür; (6) İşlem Geçmişi sekmesi → `aksiyonEtiketi['subscription.extended']` etiketi görünür; (7) olmayan org: `fetchOrganizationDetail` `Error('bulunamadi')` reddi → `PLATFORM_ADMIN_METIN.hatalar.bulunamadi` metni görünür.

Koştur → FAIL. Beklenen.

- [x] **Step 2: Ekranı yaz**

`detail.tsx` iskeleti (bileşen imzalarını gerçek ui dosyalarıyla eşleştir; sekmeler `components/ui/tabs.tsx`):

```tsx
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { EmptyState } from '../../../components/ui/empty-state';
import { PageHeader } from '../../../components/ui/page-header';
import { RoleBadge } from '../../../components/ui/role-badge';
import { Skeleton } from '../../../components/ui/skeleton';
import { Stat } from '../../../components/ui/stat';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import {
  platformAdminKeys,
  fetchOrganizationDetail,
  fetchOrgStaff,
  fetchOrgAudit,
  fetchAdminOrganizations,
  type AdminOrganizationRow,
  type SubscriptionStatus,
} from '../../../features/platform-admin/api';
import { PLATFORM_ADMIN_METIN, mapPlatformAdminError } from '../../../features/platform-admin/messages';
import {
  ExtendSubscriptionDialog,
  ChangePlanDialog,
  FeatureOverrideSheet,
} from '../../../features/platform-admin/components/manage-org-dialogs';
import { formatAbonelikBitisi } from '../../../features/subscription/messages';

// routes/admin/organizations/detail.tsx — G35 Görev 7 (spec §6): okul detayı,
// 4 sekme. Aksiyon diyalogları listeyle AYNI bileşenler (kod tekrarı yok) —
// target'ları liste sorgusundan bulunur (dashboard'daki adaptör yaklaşımı).
// Sayılar RPC'den gelir; kişi listesi YALNIZ personel (K1 — çocuk/veli adı yok).

const DURUM_TONE: Record<SubscriptionStatus, BadgeTone> = {
  trialing: 'info',
  active: 'success',
  past_due: 'danger',
  cancelled: 'neutral',
};
const M = PLATFORM_ADMIN_METIN.detay;

export default function AdminOrgDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orgId = id ?? '';

  const detayQuery = useQuery({
    queryKey: platformAdminKeys.organization(orgId),
    queryFn: () => fetchOrganizationDetail(orgId),
    enabled: Boolean(orgId),
  });
  const staffQuery = useQuery({
    queryKey: platformAdminKeys.staff(orgId),
    queryFn: () => fetchOrgStaff(orgId),
    enabled: Boolean(orgId),
  });
  const auditQuery = useQuery({
    queryKey: platformAdminKeys.audit(orgId),
    queryFn: () => fetchOrgAudit(orgId),
    enabled: Boolean(orgId),
  });
  const listQuery = useQuery({
    queryKey: platformAdminKeys.organizations(),
    queryFn: fetchAdminOrganizations,
  });

  const [extendAcik, setExtendAcik] = useState(false);
  const [planAcik, setPlanAcik] = useState(false);
  const [overrideAcik, setOverrideAcik] = useState(false);
  const listeSatiri: AdminOrganizationRow | null =
    (listQuery.data ?? []).find((org) => org.organizationId === orgId) ?? null;

  // ... yükleniyor: Skeleton'lar; hata: EmptyState + mapPlatformAdminError(detayQuery.error)
  //     ('bulunamadi' metni de bu haritadan gelir) + tekrar dene.
  // İçerik yapısı:
  //  <Link to="/admin/organizations"> <ArrowLeft/> {M.geriDon} </Link>
  //  <PageHeader title={detay.kunye.name} actions={Uzat/Paket Değiştir/Özellikler düğmeleri (listeSatiri null ise disabled)} />
  //  yanında <Badge tone=...>{okulDurumEtiketi}</Badge>
  //  <Tabs defaultValue="ozet">
  //    ozet: 4'lü Stat grid (cocuk/personel kartlarında listeSatiri'nin plan
  //          limitiyle limitDoluluk(kullanilan, limit) hint'i + altında dashboard
  //          dağılım kalıbıyla AYNI ince doluluk çubuğu — spec §6 "limit doluluk
  //          çubukları"; limit null ise çubuk çizilmez, yalnız 'Sınırsız')
  //          + künye Card (kayitTarihi=formatAbonelikBitisi(createdAt), kurucu ad+email veya kurucuYok)
  //    abonelik: Card + ham <table> (kolonlar plan/durum/bitis/baslangic/not; durum Badge DURUM_TONE)
  //    personel: Card + ham <table> (ad [adYok fallback] / RoleBadge / e-posta / formatAbonelikBitisi(joinedAt))
  //    islemGecmisi: Card + ham <table> (aksiyonEtiketi[action] ?? action / formatAbonelikBitisi(createdAt) / actorEmail)
  //  </Tabs>
  //  + üç diyalog (target={acik ? listeSatiri : null} kalıbıyla; onOpenChange kapatınca state false)
}
```

Tablolar `organizations/index.tsx`'teki AYNI ham-`<table>` kalıbıyla kurulur (thead sınıfları birebir). Her sekmenin kendi boş durumu: `M.abonelikGecmisi.bos` / `M.personel.bos` / `M.islemGecmisi.bos`. staff/audit sorgularının yükleniyor/hata durumları sekme İÇİNDE Skeleton / `EmptyState`+tekrar-dene ile karşılanır (ana künye hatası tüm sayfayı EmptyState yapar).

- [x] **Step 3: Liste satırından link + rota**

`organizations/index.tsx`: okul adı hücresindeki `<span>`'ı `<Link to={`/admin/organizations/${org.organizationId}`} className="text-body font-semibold text-natural-text hover:underline">` yap (satırın DropdownMenu aksiyonları AYNEN kalır). Test dosyasında okul adına `getByRole('link', ...)` uyarlaması gerekiyorsa yap.
router.tsx: `const AdminOrgDetailPage = lazy(() => import('./admin/organizations/detail'));` + children'a `{ path: '/admin/organizations/:id', element: suspended(<AdminOrgDetailPage />) }`.

- [x] **Step 4: Koştur + Commit**

`npm run test -- admin-org-detail admin-organizations` → PASS; `npm run typecheck` → 0.

```bash
git add apps/web/src/routes/admin/organizations apps/web/src/routes/router.tsx apps/web/tests/routes/admin-org-detail.test.tsx apps/web/tests/routes/admin-organizations.test.tsx
git commit -m "feat(platform-panel): okul detay ekrani 4 sekme (G35 Gorev 7)"
```

---

### Görev 8: Plan kataloğu ekranı

**Files:**
- Create: `apps/web/src/routes/admin/plans.tsx`
- Create: `apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx`
- Modify: `apps/web/src/routes/router.tsx` + `admin-shell.tsx` (nav'a Planlar)
- Create: `apps/web/tests/routes/admin-plans.test.tsx`

**Interfaces:**
- Consumes: `fetchAdminPlans/updatePlan` + `platformAdminKeys.plans()` (Görev 4), `FEATURE_KEYS` (@shared/features), `ozelliklerSheet.ozellikEtiket` haritası, `ConfirmDialog`, `FormField/Input/Switch/Dialog`.
- Produces: `/admin/plans` rotası.

- [x] **Step 1: Kırmızı test**

`admin-plans.test.tsx` — mock `fetchAdminPlans`/`updatePlan`. Testler: (1) yükleniyor iskelet; (2) hata + tekrar dene; (3) içerik: 4 plan kartı (fikstür trial/starter/pro/enterprise), fiyat metni, `sinirsiz` etiketi (enterprise `maxChildren: null`); (4) düzenleme akışı: "Düzenle" → diyalog açılır, fiyat alanına yeni değer, özellik switch'i çevir, Kaydet → ConfirmDialog onayı → `updatePlan` DOĞRU input'la çağrılır (`expect(mockedUpdatePlan).toHaveBeenCalledWith({ code: 'starter', priceMonthly: 299, maxChildren: 50, maxStaff: 8, features: { fees: true, lottery: false, ai: false, parent_portal: false, excel_export: false, multi_branch: false } })`) ve başarı toast metni `planlar.duzenleDialog.basarili` görünür; (5) `updatePlan` reddi (`Error('gecersiz_girdi')`) → `hatalar.gecersiz_girdi` toast'u.

Koştur → FAIL. Beklenen.

- [x] **Step 2: Diyaloğu yaz**

`plan-duzenle-dialog.tsx` — kalıp `manage-org-dialogs.tsx`'teki `ChangePlanDialog` (Dialog + FormField + mutation + toast + invalidate). İçerik: fiyat `Input type="number" min=0`, iki limit `Input type="number"` (boş string → null), 6 `FEATURE_KEYS` anahtarı için `Switch` + `ozelliklerSheet.ozellikEtiket` etiketi. Kaydet düğmesi ÖNCE `ConfirmDialog`'u açar (`planlar.kaydetOnay`), onayda `updatePlan` mutasyonu; `onSuccess`: `platformAdminKeys.plans()` + `platformAdminKeys.organizations()` + `platformAdminKeys.dashboard()` invalidate + toast + kapan. `onError`: `toast.error(mapPlatformAdminError(error))`. Props: `{ target: AdminPlanRow | null; onOpenChange: (open: boolean) => void }` (liste kalıbıyla AYNI id-değil-kopya notu geçerli değil — plans satırı küçük, doğrudan kopya kabul).

- [x] **Step 3: Ekranı yaz**

`plans.tsx`: `PageHeader title={planlar.baslik}` + 4 durum + `grid gap-4 md:grid-cols-2 lg:grid-cols-4` plan kartları. Her kart: `CardTitle` plan adı + `planlar.kart.fiyat(paraBicimle(priceMonthly))` (Görev 6'daki `paraBicimle` KOPYALANMAZ — onu `features/platform-admin/messages.ts`'e `paraBicimle` export'u olarak taşı, dashboard da oradan import etsin) + limit satırları (`sinirsiz` fallback) + aktif özellik etiketleri (features'ta `=== true` olanlar `ozellikEtiket` haritasından, accent pill DEĞİL düz metin listesi — özellik bir DURUM değil ama kimlik de değil; `text-caption text-natural-text-secondary` satırları yeterli) + `Düzenle` düğmesi (`duzenleEtiketi` aria-label). Trial kartı da düzenlenebilir (fiyatı 0 kalır — karar admin'in).

- [x] **Step 4: Rota + nav**

router.tsx: `const AdminPlansPage = lazy(() => import('./admin/plans'));` + `{ path: '/admin/plans', element: suspended(<AdminPlansPage />) }`. admin-shell.tsx `NAV_OGELERI` sonuna: `{ to: '/admin/plans', label: PLATFORM_ADMIN_METIN.kabuk.planlar, icon: Package }` (lucide `Package`).

- [x] **Step 5: Koştur + Commit**

`npm run test -- admin-plans admin-dashboard` → PASS; `npm run typecheck` → 0.

```bash
git add apps/web/src/routes/admin/plans.tsx apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx apps/web/src/features/platform-admin/messages.ts apps/web/src/routes/admin/index.tsx apps/web/src/routes/router.tsx apps/web/src/components/layout/admin-shell.tsx apps/web/tests/routes/admin-plans.test.tsx
git commit -m "feat(platform-panel): plan katalogu ekrani + duzenleme diyalogu (G35 Gorev 8)"
```

---

### Görev 9: Kapanış — doküman + tam koşu

**Files:**
- Modify: `teknik-mimari.md`
- Modify: `docs/plans/35-platform-panel-ap1.md` (checkbox işaretleri güncel kalmış olmalı)

- [x] **Step 1: teknik-mimari.md güncellemeleri**

1. §5.1 platform_admin satırı: "Ayrı panel" ifadesine "(G35 AP1: AdminShell + /admin ağacı — Genel Bakış, Okullar+detay, Planlar)" notu.
2. §7.2c audit kataloğuna `plan.catalog_updated` (organization_id NULL, diff içeriğiyle) eklenir.
3. §11.1 ekran envanteri: #23 satırı "→ G35'te 4 ekranlı /admin ağacına genişledi" revizyonu + yeni satırlar: `/admin` Genel Bakış ✅ · `/admin/organizations/:id` Okul detayı ✅ · `/admin/plans` Plan kataloğu ✅ (numaralandırma envanterin mevcut düzenine uyarak — yeni numara ver, eskisini değiştirme).
4. §6.2'ye tek cümle: plan fiyat/limit/özellik güncellemesi artık panelden (`admin_update_plan`), fiyat girme 🔒 kullanıcı adımı panel üzerinden yapılabilir hale geldi.

- [x] **Step 2: Tam doğrulama koşusu**

Sırayla, hepsi yeşil olmadan kapanmaz:

```
npx supabase db reset; npx supabase test db        # repo kökü — 87 dosya PASS
cd apps/web
npm run test                                        # vitest tamamı
npm run lint
npm run build
npm run check:bundle                                # entry bütçesi ihlalsiz
```

Çıktılar rapora/commit gövdesine özetlenir (sayılar: pgTAP assert, vitest test, entry KB).

- [x] **Step 3: Commit**

```bash
git add teknik-mimari.md docs/plans/35-platform-panel-ap1.md
git commit -m "docs(platform-panel): teknik-mimari G35 AP1 revizyonlari + kapanis kosusu (G35 Gorev 9)"
```

---

## Görev-sonrası notlar (yürütücüye)

- Her görev sonunda ilgili checkbox'lar bu dosyada işaretlenir.
- Ekran görevlerinde (5-8) iki temada göz kontrolü: `npm run dev` + tema anahtarı (AdminShell'deki ThemeToggle) — token dışı renk sızıntısı design-guard'a takılır ama yerleşim bozukluğu ancak gözle görülür.
- Kapsam dışı bulgular commit'e KARIŞTIRILMAZ — görev raporunun sonunda "Kapsam dışı bulgular" başlığıyla listelenir.
- Bilinçli sapmalar (şimdiden bilinenler): (1) AdminShell menü aktif zemini mor DEĞİL mevcut sidebar token'ı (kontrast gerekçesi admin-shell.tsx başlık yorumunda); (2) `paraBicimle` messages.ts'e taşınır (Görev 8) — iki ekranda kopya bırakılmaz.
