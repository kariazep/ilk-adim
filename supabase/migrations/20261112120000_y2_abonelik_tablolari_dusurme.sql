-- 20261112120000_y2_abonelik_tablolari_dusurme.sql — Y2-4: dört abonelik tablosunun düşürülmesi ve denetim izin listesinin 40 → 28 anahtara inmesi
--
-- Amaç: yerel Windows geçişinde (tek yöneticili, aboneliksiz uygulama) abonelik veri modeli kalkar.
-- Y2-2 SQL ve Edge Function kapılarını, Y2-3 ürün sahibi panelinin abonelik yüzeyini ve deneme e-postası
-- hattını söktü; bu dosyadan önce hiçbir public işlev, görünüm ya da başka tablonun politikası dört tabloya
-- (trial_notifications, subscription_requests, subscriptions, plans) başvurmaz. Dört tablo düşer; tablolarla
-- birlikte on RLS politikası, beş tetikleyici (destek_yazma_bekci x4 + subscriptions.set_updated_at), kısmi
-- tekil indeksler (subscription_requests_tek_pending dahil), kolon hakları, CHECK kısıtları ve tabloların
-- kendi yabancı anahtarları gider. Ürün sahibi denetim izin listesi (admin_audit_actions()) abonelik / plan /
-- deneme e-postası çalışmalarının 12 anahtarını bırakır.
-- Kaynak: docs/superpowers/plans/2026-11-11-y2-abonelik-sokumu-plani.md (Koşu Y2-4) ve
-- docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md (§10).
--
-- DEĞİŞMEYENLER: dört tablo dışında hiçbir tabloya, politikaya, tetikleyiciye, indekse ya da işleve dokunulmaz
-- (tek istisna admin_audit_actions()); erişim hakkı (yetki verme ya da alma) ifadesi yazılmaz — işlevin
-- ACL'si ve sahipliği create or replace ile korunur. Bu migration audit_log'a satır yazmaz.
--
-- YÖNTEM — RESTRICT kip: zincirleme silme YOK, varlık koşulu YOK; bağımlı bir nesne kalmışsa düşürme hata
-- verir ve migration durur. Sıra yabancı anahtar yönüdür: trial_notifications → subscription_requests →
-- subscriptions → plans.
--   1) Ön denetim (düşürmelerden ÖNCE; tutmazsa migration düşer): (a) yorumsuz gövdesi dört tablodan birini
--      anan public işlev 0; (b) tablosu dört tablodan biri OLMAYAN politikalarda (tüm şemalar, storage dahil)
--      bu adlar 0; (c) dört tabloya bağımlı görünüm / kural 0; (d) dışarıdan dört tabloya yabancı anahtar 0.
--   2) Düşürme. Önce plans_abone_select politikası düşer: plans tablosu üstündedir ama subscriptions
--      tablosunu okur (pg_depend normal bağımlılığı); önce düşürülmezse subscriptions düşürmesi
--      'other objects depend on it' hatasıyla durur. Sonra dört tablo, yukarıdaki sırayla.
--   3) admin_audit_actions(): gövde kaynağı KATALOGDUR (yerel pg_get_functiondef; Y0 dökümü
--      docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql ile aynıdır) — başka bir
--      migration dosyasından KOPYALANMAZ. Katalogdaki 40 anahtardan 12'si çıkar, kalan 28 katalogdaki
--      SIRAYLA ve katalogdaki gövde biçimiyle yazılır; nitelikler (IMMUTABLE, search_path) aynen kalır.
--      Çıkan 12 anahtar: subscription.extended, subscription.plan_changed, subscription.upgrade_requested,
--      feature.override_changed, subscription_request.created, subscription_request.resolved,
--      plan.catalog_updated, plan.created, plan.activated, plan.deactivated, plan.deleted,
--      trial_email.retried. Üreticileri Y2-3'te düştü; tarihî audit_log satırları için etiket korunmaz
--      (veri göçü yok, K-YW-2).
--   4) Son denetim: public BASE TABLE 86; dört tablo ve plans_abone_select yok; izin listesi 28 anahtar,
--      tekrarsız, çıkan 12 anahtardan hiçbiri içinde değil ve beklenen sırayla özdeş; işlev IMMUTABLE,
--      invoker, search_path=public; anon'un public şemasında tablo / görünüm / sequence hakkı 0;
--      admin_audit_actions() anon için yürütülemez, authenticated için yürütülebilir.
--
-- Ölçüm notları (yerel katalog, db reset sonrası, son damga 20261112110000 durumuna göre): public BASE TABLE
-- 90 → 86; izin listesi 40 → 28; anon'un public tablo hakkı 1 (plans SELECT) → 0; authenticated'ın tablo
-- düzeyinde SELECT'i olmayan tablo 11 → 10; public işlev sayısı (280) DEĞİŞMEZ. Bu sayılardan son denetim
-- do-block'unun kilitlediği değerler migration'ı düşürür; public işlev toplamı yalnız ölçüm notudur.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu
-- dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır; dört
-- tablo, politikaları, tetikleyicileri ve izin listesi 20261112110000 damgasındaki durumuna döner. Tablo
-- tanımları tarihçededir: 20260727214711_platform.sql, 20260828120000_g36_talep_sema.sql,
-- 20260922100000_g72_deneme_bitis_epostasi.sql ve 20261005100000_g103_abonelik_sema.sql. admin_audit_actions()
-- işlevinin 40 anahtarlı önceki tanımı Y0 dökümündedir (docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/
-- fonksiyonlar.sql).

-- ════════════════════════════════════════════════════════════════════
-- 1. Ön denetim — düşürmelerden ÖNCE; tutmazsa migration düşer
-- ════════════════════════════════════════════════════════════════════

do $y24on$
declare
  v_adlar  text;
  v_dort   constant regclass[] := array[
    'public.trial_notifications', 'public.subscription_requests',
    'public.subscriptions', 'public.plans']::regclass[];
begin
  -- (a) hiçbir public işlevin yorumsuz gövdesi dört tablodan birini anmaz
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prokind = 'f'
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g')
         ~ $r$\m(subscriptions|subscription_requests|plans|trial_notifications)\M$r$;
  if v_adlar is not null then
    raise exception 'Y2-4 on denetim (a): abonelik tablolarina basvuran islev var: %', v_adlar;
  end if;

  -- (b) dört tablodan biri OLMAYAN tabloların politikaları (tüm şemalar, storage dahil) bu adlara başvurmaz
  select string_agg(p.schemaname || '.' || p.tablename || ':' || p.policyname, ', '
                    order by p.schemaname, p.tablename, p.policyname) into v_adlar
    from pg_policies p
   where not (format('%I.%I', p.schemaname, p.tablename)::regclass = any (v_dort))
     and (coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''))
         ~ $r$\m(subscriptions|subscription_requests|plans|trial_notifications)\M$r$;
  if v_adlar is not null then
    raise exception 'Y2-4 on denetim (b): baska tablonun politikasi abonelik tablosuna basvuruyor: %', v_adlar;
  end if;

  -- (c) dört tabloya bağımlı, kendisi dört tablodan biri OLMAYAN görünüm / kural yok
  select string_agg(distinct c.relname::text, ', ') into v_adlar
    from pg_depend d
    join pg_rewrite rw on rw.oid = d.objid
    join pg_class c on c.oid = rw.ev_class
   where d.classid = 'pg_rewrite'::regclass
     and d.refclassid = 'pg_class'::regclass
     and d.refobjid = any (v_dort)
     and not (rw.ev_class = any (v_dort));
  if v_adlar is not null then
    raise exception 'Y2-4 on denetim (c): abonelik tablolarina bagli gorunum / kural var: %', v_adlar;
  end if;

  -- (d) dört tabloya DIŞARIDAN yabancı anahtar yok
  select string_agg(k.conname::text, ', ' order by k.conname) into v_adlar
    from pg_constraint k
   where k.contype = 'f'
     and k.confrelid = any (v_dort)
     and not (k.conrelid = any (v_dort));
  if v_adlar is not null then
    raise exception 'Y2-4 on denetim (d): abonelik tablolarina disaridan yabanci anahtar var: %', v_adlar;
  end if;
end
$y24on$;

-- ════════════════════════════════════════════════════════════════════
-- 2. Düşürme — RESTRICT kip, yabancı anahtar yönünde (zincirleme silme YOK, varlık koşulu YOK)
-- ════════════════════════════════════════════════════════════════════

-- plans_abone_select politikası plans tablosu üstündedir ama subscriptions tablosunu okur; subscriptions
-- düşürülmeden önce kendisi düşürülmek zorundadır (aksi hâlde sonraki düşürme bağımlılık hatasıyla durur).
drop policy plans_abone_select on public.plans;

drop table public.trial_notifications;
drop table public.subscription_requests;
drop table public.subscriptions;
drop table public.plans;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_audit_actions() — izin listesi 40 → 28 anahtar (12 abonelik / plan / deneme e-postası anahtarı çıkar)
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
set search_path = public
as $$
  select array[
    'org.suspended',
    'org.reactivated',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export',
    'org.created',
    'staff_member.imported',
    'parent.invited_bulk',
    'fee_adjustment.saved',
    'fee_adjustment.deleted',
    'invoice.items_updated',
    'document.generated',
    'platform.org_viewed',
    'platform.staff_viewed',
    'platform.ticket_viewed',
    'platform.invitations_viewed'
  ]::text[];
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. Son denetim — kilitler ölçülen değerlerle; tutmazsa migration düşer
-- ════════════════════════════════════════════════════════════════════

do $y24son$
declare
  v_adlar     text;
  v_sayi      int;
  v_cikan     constant text[] := array[
    'subscription.extended', 'subscription.plan_changed', 'subscription.upgrade_requested',
    'feature.override_changed', 'subscription_request.created', 'subscription_request.resolved',
    'plan.catalog_updated', 'plan.created', 'plan.activated', 'plan.deactivated', 'plan.deleted',
    'trial_email.retried'];
  v_beklenen  constant text[] := array[
    'org.suspended', 'org.reactivated', 'support_ticket.opened', 'support_ticket.replied',
    'support_ticket.closed', 'support_ticket.priority_changed', 'support_ticket.attachment_uploaded',
    'support.session_started', 'support.session_ended', 'support.write_approved', 'support.write_rejected',
    'member.2fa_recovery_used', 'invitation.platform_resent', 'security.password_reset_requested',
    'platform.announcement_published', 'platform.announcement_unpublished', 'platform.export',
    'org.created', 'staff_member.imported', 'parent.invited_bulk', 'fee_adjustment.saved',
    'fee_adjustment.deleted', 'invoice.items_updated', 'document.generated', 'platform.org_viewed',
    'platform.staff_viewed', 'platform.ticket_viewed', 'platform.invitations_viewed'];
begin
  -- (a) public BASE TABLE sayısı 90 → 86
  select count(*)::int into v_sayi
    from information_schema.tables
   where table_schema = 'public'
     and table_type = 'BASE TABLE';
  if v_sayi <> 86 then
    raise exception 'Y2-4 son denetim (a): public BASE TABLE sayisi 86 olmali, bulunan %', v_sayi;
  end if;

  -- (b) dört tablo ve plans_abone_select politikası yok
  select string_agg(t.ad, ', ' order by t.ad) into v_adlar
    from unnest(array['plans', 'subscriptions', 'subscription_requests', 'trial_notifications']) as t(ad)
   where to_regclass('public.' || t.ad) is not null;
  if v_adlar is not null then
    raise exception 'Y2-4 son denetim (b): dusmesi gereken tablo duruyor: %', v_adlar;
  end if;
  select count(*)::int into v_sayi from pg_policies where policyname = 'plans_abone_select';
  if v_sayi <> 0 then
    raise exception 'Y2-4 son denetim (b): plans_abone_select politikasi duruyor';
  end if;

  -- (c) izin listesi: 28 anahtar, tekrarsız, çıkan 12 anahtardan hiçbiri yok, beklenen sırayla özdeş
  select cardinality(public.admin_audit_actions()) into v_sayi;
  if v_sayi <> 28 then
    raise exception 'Y2-4 son denetim (c): admin_audit_actions() 28 anahtar olmali, bulunan %', v_sayi;
  end if;
  select count(distinct a)::int into v_sayi from unnest(public.admin_audit_actions()) as a;
  if v_sayi <> 28 then
    raise exception 'Y2-4 son denetim (c): admin_audit_actions() tekrarsiz 28 anahtar olmali, bulunan %', v_sayi;
  end if;
  select string_agg(a, ', ' order by a) into v_adlar
    from unnest(public.admin_audit_actions()) as a
   where a = any (v_cikan);
  if v_adlar is not null then
    raise exception 'Y2-4 son denetim (c): cikmasi gereken anahtar listede duruyor: %', v_adlar;
  end if;
  if public.admin_audit_actions() is distinct from v_beklenen then
    raise exception 'Y2-4 son denetim (c): admin_audit_actions() icerigi ya da sirasi beklenenden farkli';
  end if;

  -- (d) işlev nitelikleri korundu: IMMUTABLE, invoker, search_path=public
  select count(*)::int into v_sayi
    from pg_proc p
   where p.oid = 'public.admin_audit_actions()'::regprocedure
     and p.provolatile = 'i'
     and p.prosecdef = false
     and p.proconfig = array['search_path=public']::text[];
  if v_sayi <> 1 then
    raise exception 'Y2-4 son denetim (d): admin_audit_actions() nitelikleri (immutable / invoker / search_path) korunmadi';
  end if;

  -- (e) anon'un public şemasında tablo / görünüm / sequence hakkı yok (G40 GRUP 2 ölçümüyle aynı)
  select count(*)::int into v_sayi
    from pg_class c,
         aclexplode(coalesce(c.relacl,
                    acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner))) a
   where c.relnamespace = 'public'::regnamespace
     and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S')
     and a.grantee = 'anon'::regrole::oid;
  if v_sayi <> 0 then
    raise exception 'Y2-4 son denetim (e): anon in public semasinda % tablo / gorunum / sequence hakki var, 0 olmali', v_sayi;
  end if;

  -- (f) admin_audit_actions(): anon yürütemez, authenticated yürütebilir
  if has_function_privilege('anon', 'public.admin_audit_actions()', 'execute') then
    raise exception 'Y2-4 son denetim (f): anon admin_audit_actions() yurutebiliyor';
  end if;
  if not has_function_privilege('authenticated', 'public.admin_audit_actions()', 'execute') then
    raise exception 'Y2-4 son denetim (f): authenticated admin_audit_actions() yurutemiyor';
  end if;

  raise notice 'Y2-4 son denetim: public BASE TABLE 86, dort abonelik tablosu dustu, izin listesi 28 anahtar (12 cikti), anon tablo hakki 0';
end
$y24son$;
