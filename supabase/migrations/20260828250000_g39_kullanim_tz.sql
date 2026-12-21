-- G39 final fix (A1, final-review.md §4.2) — `admin_get_org_usage` içindeki
-- `yoklama_gunu`/`gunluk_rapor` sayaçları çıplak `current_date - 30` kullanıyordu;
-- repodaki bağlayıcı kalıp (20260807130000_mazeret_tz.sql emsali)
-- `(now() at time zone 'Europe/Istanbul')::date - 30`'dur. `current_date` sunucu
-- (UTC) takvim gününü verir; TR saatiyle 00:00-03:00 penceresinde (UTC+3) bu,
-- gerçek İstanbul gününden BİR GÜN GERİDE kalır → pencere fiilen 31 gün olur.
-- Aynı `son_30g` nesnesindeki diğer üç sayaç (`duyuru`/`fatura`/`destek_talebi`)
-- zaten `now() - interval '30 days'` kullanıyor — bu düzeltme tek başlık altındaki
-- iki farklı pencere semantiğini birleştirir. Gövdenin geri kalanı
-- (20260828240000_g39_kullanim_rpc.sql) AYNEN korunur, yalnız iki satır değişir.
--
-- GERİ ALMA (önceki gövdeye dönüş — yalnız iki satır):
--   'yoklama_gunu', (
--     select count(distinct a.date) from attendance a
--      where a.organization_id = p_org and a.date >= current_date - 30
--   ),
--   'gunluk_rapor', (
--     select count(*) from daily_reports dr
--      where dr.organization_id = p_org and dr.date >= current_date - 30
--   ),
--
-- pgTAP 91'i ETKİLEMEZ: BÖLÜM B fikstürleri `current_date` bazlı yazılmıştır
-- (91_g39_denetim_kullanim.sql:204-222 — attendance + daily_reports), İstanbul
-- saatine çekilen sınır aynı takvim gününü üretir — assert 75/76 (final fix
-- öncesi numaralandırmada 72/73) kırmızıya dönmez.

create or replace function public.admin_get_org_usage(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
  v_plan_kodu text;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: girdi.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3: varlık.
  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  -- Güncel abonelik: YALNIZ 'trialing' | 'active' (spec §7.3). 'past_due'
  -- kapsam DIŞIDIR — orada "planı var" demek yanıltıcı olurdu ve cocuk_limit
  -- de anlamsızlaşırdı. subscriptions üzerindeki partial unique
  -- (organization_id) where status in ('trialing','active','past_due')
  -- en fazla TEK satır bırakır; `limit 1` yalnız sigortadır.
  select s.plan_code into v_plan_kodu
    from subscriptions s
   where s.organization_id = p_org
     and s.status in ('trialing','active')
   limit 1;

  select jsonb_build_object(
    -- Son giriş: okulun AKTİF üyelerinin en yenisi. auth.users.last_sign_in_at
    -- repoda ilk kez BURADA okunur; hiç giriş yapılmamışsa null döner.
    'son_giris', (
      select max(u.last_sign_in_at)
        from organization_members m
        join auth.users u on u.id = m.user_id
       where m.organization_id = p_org and m.status = 'active'
    ),
    -- Son işlem: audit_log (organization_id, created_at desc) indeksi.
    'son_islem', (
      select max(al.created_at) from audit_log al where al.organization_id = p_org
    ),
    'aktif_personel', (
      select count(*) from organization_members m
       where m.organization_id = p_org and m.status = 'active'
         and m.role in ('owner','admin','teacher','accounting')
    ),
    'aktif_veli', (
      select count(*) from organization_members m
       where m.organization_id = p_org and m.status = 'active' and m.role = 'parent'
    ),
    'cocuk', (
      select count(*) from children c
       where c.organization_id = p_org and c.status = 'active' and c.deleted_at is null
    ),
    'plan_var', v_plan_kodu is not null,
    -- cocuk_limit YALNIZ plan_var true iken anlamlıdır; plansız okulda alt
    -- sorgu satır bulamaz → null (ekran "Sınırsız" YAZMAZ, düz sayı gösterir).
    'cocuk_limit', (
      select pl.max_children from plans pl where pl.code = v_plan_kodu
    ),
    'son_30g', jsonb_build_object(
      -- Yoklama: GÜN sayısı (satır değil) — 20 çocuklu bir gün 1 sayılır.
      -- G39 final fix A1: İstanbul günü sınırı (mazeret_tz emsali AYNEN).
      'yoklama_gunu', (
        select count(distinct a.date) from attendance a
         where a.organization_id = p_org
           and a.date >= (now() at time zone 'Europe/Istanbul')::date - 30
      ),
      -- G39 final fix A1: İstanbul günü sınırı (mazeret_tz emsali AYNEN).
      'gunluk_rapor', (
        select count(*) from daily_reports dr
         where dr.organization_id = p_org
           and dr.date >= (now() at time zone 'Europe/Istanbul')::date - 30
      ),
      -- Duyuru: YAYIMLANMIŞ ve SİLİNMEMİŞ olanlar — okulun kendi listesiyle aynı
      -- filtre (apps/web/src/features/announcements/api.ts:78 `.is('deleted_at',
      -- null)`); taslak (published_at null) karşılaştırmada zaten elenir.
      'duyuru', (
        select count(*) from announcements an
         where an.organization_id = p_org
           and an.published_at >= now() - interval '30 days'
           and an.deleted_at is null
      ),
      -- Fatura: OLUŞTURMA tarihi (due_date DEĞİL — "okul ne kadar kullanıyor"
      -- sorusunun cevabı kesilen fatura sayısıdır) ve SİLİNMEMİŞ — okulun üç
      -- okuma yoluyla aynı filtre (apps/web/src/features/fees/api.ts:346,425,651
      -- `.is('deleted_at', null)`).
      'fatura', (
        select count(*) from invoices inv
         where inv.organization_id = p_org
           and inv.created_at >= now() - interval '30 days'
           and inv.deleted_at is null
      ),
      'destek_talebi', (
        select count(*) from support_tickets t
         where t.organization_id = p_org
           and t.created_at >= now() - interval '30 days'
      )
    )
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler — `create or replace function` ACL'i KORUR ama §7 kuralı gereği
-- üçlü revoke/grant yine yazılır (emsal: 20260807130000_mazeret_tz.sql).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.admin_get_org_usage(uuid) from public;
revoke execute on function public.admin_get_org_usage(uuid) from anon;
grant  execute on function public.admin_get_org_usage(uuid) to authenticated;
