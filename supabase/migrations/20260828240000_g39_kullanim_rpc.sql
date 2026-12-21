-- G39 Task 2 (docs/plans/39-denetim-kullanim.md) — okul detayının "Kullanım"
-- sekmesinin TEK RPC'si. Spec:
-- docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md §7.3.
--
-- İŞ LİSTESİ:
--   1. admin_get_org_usage(p_org uuid) returns jsonb — DEFINER; kapı sırası
--      platform → gecersiz_girdi → bulunamadi (admin_get_organization,
--      20260828100000:105-182 kalıbı AYNEN). Tek çağrıda: son giriş, son işlem,
--      aktif personel/veli/çocuk, plan_var + cocuk_limit, son 30 gün 5 sayaç.
--
-- GERİ ALMA:
--   drop function if exists public.admin_get_org_usage(uuid);
--
-- NE YAPMADIĞI (bağlayıcı sınır):
--   * `mesaj` sayacı YOKTUR: `messages` tablosunda org-öncü indeks yoktur
--     (`grep create index` → isabet yok) ve sırf bir sayaç için indeks
--     EKLENMEZ (§10 borç).
--   * `admin_dashboard_stats` DEĞİŞTİRİLMEZ.
--   * Hiçbir tabloya indeks EKLENMEZ: beş sayacın beşi de mevcut org-öncü
--     bileşik indekslerden satır alır (attendance/daily_reports
--     `(organization_id, date)`, announcements `(organization_id,
--     published_at desc)`, invoices `(organization_id, due_date)`,
--     support_tickets `(organization_id, status, last_message_at desc)` —
--     son ikisinde tarih süzgeci indeksten SONRA uygulanır, kabul).
--   * Hiçbir yazma YOK (yalnız SELECT).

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
      'yoklama_gunu', (
        select count(distinct a.date) from attendance a
         where a.organization_id = p_org and a.date >= current_date - 30
      ),
      'gunluk_rapor', (
        select count(*) from daily_reports dr
         where dr.organization_id = p_org and dr.date >= current_date - 30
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

revoke execute on function public.admin_get_org_usage(uuid) from public;
revoke execute on function public.admin_get_org_usage(uuid) from anon;
grant  execute on function public.admin_get_org_usage(uuid) to authenticated;
