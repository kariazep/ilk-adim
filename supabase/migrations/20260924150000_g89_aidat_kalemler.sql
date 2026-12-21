-- G89 Dalga A (Sonnet-A) — aidat indirim/ek kalem modeli: iki yeni tablo
-- (`fee_adjustments` çocuğa kalıcı tanım, `invoice_items` faturanın kalem
-- kırılımı) + `generate_invoices` `create or replace` (dry_run önizleme +
-- kalem hesabı) + `update_invoice_items` + `save_fee_adjustment` +
-- `delete_fee_adjustment` + `get_registration_form_data` `create or
-- replace` (`ucret.duzeltmeler`) + denetim kataloğu 32 → 35. Kaynak:
-- docs/superpowers/specs/2026-09-23-g89-aidat-kalemler-sunucu-pdf-design.md
-- K1-K5, K12, K13; docs/superpowers/plans/2026-09-23-g89-aidat-kalemler-
-- sunucu-pdf.md §0 keşif (F1-F5), "Arayüzler → SQL (Dalga A)", "Dalga A →
-- Sonnet-A" (A1-A9).
--
-- Emsal gövdeler (BİREBİR taban alındı): `generate_invoices` EN SON gövde
-- 20260827110000_g34_fatura_muhasebe.sql:26-174 (fees.manage kapısı AYNEN
-- korunur — K-G34-1); `get_registration_form_data` 20260912120000_g46_
-- get_registration_form_data.sql:16-253; RLS/mfa_aal2_kapisi/destek_yazma_
-- bekci kalıbı 20260924110000_g87_analytics_a.sql:106-127; üç kapı (yetkisiz/
-- abonelik_yok/ozellik_yok) + `for update` kilidi `record_payment`
-- 20260825130000_g30_dekont_sema.sql:439-596.
--
-- ⚠ `not in (select` KULLANILMADI — tüm negatif kümeler `coalesce`/`not
-- exists` ile fail-closed yazıldı (CLAUDE.md §Kod).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.update_invoice_items(jsonb);
--   drop function if exists public.delete_fee_adjustment(jsonb);
--   drop function if exists public.save_fee_adjustment(jsonb);
--   -- generate_invoices: önceki gövdeyi 20260827110000_g34_fatura_muhasebe.sql:26-174'ten
--   --   `create or replace function` ile geri yükle (fees.manage kapısı, dry_run/kalem YOK).
--   -- get_registration_form_data: önceki gövdeyi 20260912120000_g46_get_registration_form_data.sql:16-253'ten
--   --   `create or replace function` ile geri yükle (ucret.duzeltmeler YOK, pl lateral'inde academic_year YOK).
--   -- admin_audit_actions: 35 → 32, aşağıdaki 3 satırı listeden çıkar
--   --   ('fee_adjustment.saved','fee_adjustment.deleted','invoice.items_updated')
--   --   ve 20260924130000_g88_ice_aktarma_servis_aidat.sql:891-930'daki 32
--   --   anahtarlık gövdeyi `create or replace function` ile geri yükle.
--   drop trigger if exists destek_yazma_bekci on public.invoice_items;
--   drop policy if exists mfa_aal2_kapisi on public.invoice_items;
--   drop table if exists public.invoice_items;
--   drop trigger if exists destek_yazma_bekci on public.fee_adjustments;
--   drop policy if exists mfa_aal2_kapisi on public.fee_adjustments;
--   drop table if exists public.fee_adjustments;

-- ════════════════════════════════════════════════════════════════════
-- 1. fee_adjustments (spec K1) — çocuğa KALICI tanım (plana değil çocuğa
--    bağlı: plan değişse de kardeş indirimi kalır). organization_id İLK
--    kolon (CLAUDE.md §4). location_id YOK (kampüs boyutu yok — F1 notu).
-- ════════════════════════════════════════════════════════════════════

create table public.fee_adjustments (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  tur text not null,
  ad text not null,
  hesap text not null,
  deger numeric(12,2) not null,
  academic_year text,
  is_active boolean not null default true,
  note text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_adjustments_tur_check check (tur in ('indirim', 'ek_kalem')),
  constraint fee_adjustments_hesap_check check (hesap in ('yuzde', 'tutar')),
  constraint fee_adjustments_deger_check check (deger > 0 and deger <= 1000000),
  -- yüzde ile ifade edilen bir tanım 100'ü aşamaz (indirim %100'den fazla olamaz).
  constraint fee_adjustments_yuzde_check check (hesap <> 'yuzde' or deger <= 100),
  -- ek kalem YALNIZ tutar bazlı olur (K3: yüzde yalnız aidat tabanına uygulanır,
  -- ek kaleme uygulanacak bir "taban" yoktur — model seviyesinde imkânsız kılınır).
  constraint fee_adjustments_ek_kalem_check check (tur <> 'ek_kalem' or hesap = 'tutar'),
  constraint fee_adjustments_ad_check check (char_length(ad) between 1 and 80),
  constraint fee_adjustments_note_check check (note is null or char_length(note) <= 200),
  constraint fee_adjustments_academic_year_check
    check (academic_year is null or academic_year ~ '^[0-9]{4}-[0-9]{4}$')
);
create index on public.fee_adjustments (organization_id, child_id);

create trigger set_updated_at before update on public.fee_adjustments
  for each row execute function public.set_updated_at();

alter table public.fee_adjustments enable row level security;

-- ⚠ G25 ZORUNLULUĞU (66_mfa_aal_politika.sql kör-tarama assert 11) — HER
-- RLS-açık tabloda bu RESTRICTIVE policy zorunlu (kalıp AYNEN
-- 20260924110000_g87_analytics_a.sql:113-116).
create policy mfa_aal2_kapisi on public.fee_adjustments
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar) — kalıp AYNEN 20260924110000_g87_analytics_a.sql:124-126.
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.fee_adjustments
  for each statement execute function public.destek_yazma_bekci();

-- G40 (grant modeli KAPALI) — public tablo "kimse erişemez" doğar, ihtiyaç
-- AÇIKÇA grant edilir. Yazma yalnız aşağıdaki DEFINER RPC'ler (istemci
-- INSERT/UPDATE/DELETE policy'si HİÇ YOK).
grant select on public.fee_adjustments to authenticated;

-- F1: invoices_select ifadesi AYNEN — fee_adjustments'ta location_id
-- YOK, bu yüzden kampüs parçası (location_id in (...)) DÜŞER.
create policy fee_adjustments_select on public.fee_adjustments
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage')
  );

-- ════════════════════════════════════════════════════════════════════
-- 2. invoice_items (spec K2) — faturanın kalem kırılımı. Değişmez:
--    invoices.amount = Σaidat + Σek_kalem − Σindirim (RPC hesaplar; pgTAP
--    kilitler). Eski (kalemsiz) faturalar için geri doldurma YAPILMAZ —
--    istemci tek örtük 'aidat' kalemi türetir.
-- ════════════════════════════════════════════════════════════════════

create table public.invoice_items (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  sira smallint not null,
  tur text not null,
  ad text not null,
  tutar numeric(12,2) not null,
  fee_adjustment_id uuid references public.fee_adjustments(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint invoice_items_tur_check check (tur in ('aidat', 'indirim', 'ek_kalem')),
  -- indirim POZİTİF saklanır — işaret 'tur' kolonundan gelir (K2).
  constraint invoice_items_tutar_check check (tutar >= 0 and tutar <= 1000000),
  constraint invoice_items_ad_check check (char_length(ad) between 1 and 80),
  constraint invoice_items_sira_check check (sira >= 1),
  constraint invoice_items_invoice_sira_uq unique (invoice_id, sira)
);
create index on public.invoice_items (organization_id, invoice_id);

alter table public.invoice_items enable row level security;

create policy mfa_aal2_kapisi on public.invoice_items
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.invoice_items
  for each statement execute function public.destek_yazma_bekci();

grant select on public.invoice_items to authenticated;

-- F1: bağlı faturanın invoices_select ifadesi AYNEN (personel — fees.manage
-- + kampüs).
create policy invoice_items_select on public.invoice_items
  for select using (
    exists (
      select 1 from public.invoices i
      where i.id = invoice_items.invoice_id
        and i.organization_id in (select public.current_org_ids())
        and public.role_can(public.current_role(i.organization_id), 'fees.manage')
        and i.location_id in (select public.current_location_ids(i.organization_id))
    )
  );

-- F1: bağlı faturanın invoices_guardian_select ifadesi AYNEN (veli kendi
-- çocuğunun kalemlerini görür).
create policy invoice_items_guardian_select on public.invoice_items
  for select using (
    exists (
      select 1 from public.invoices i
      where i.id = invoice_items.invoice_id
        and i.deleted_at is null
        and i.child_id in (select public.current_guardian_child_ids())
    )
  );

-- F1: bağlı faturanın invoices_kisit_kapisi ifadesi AYNEN (kısıtlı fatura →
-- yalnız org.audit kalemleri görür).
create policy invoice_items_kisit_kapisi on public.invoice_items
  as restrictive
  to authenticated
  using (
    exists (
      select 1 from public.invoices i
      where i.id = invoice_items.invoice_id
        and (i.restricted_at is null
             or public.role_can(coalesce(public.current_role(i.organization_id), ''), 'org.audit'))
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- 3. generate_invoices(p jsonb) `create or replace` (spec K3) — taban
--    20260827110000_g34_fatura_muhasebe.sql:26-174 (fees.manage kapısı,
--    çocuk doğrulama döngüsü, idempotent üretim AYNEN); YENİ: `dry_run` +
--    kalem hesabı. İmza VE yazma dönüşü `{created, skipped}` DEĞİŞMEDİ —
--    `import_children`'ın iç çağrısı (dry_run GEÇMEZ → false) ETKİLENMEZ.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.generate_invoices(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_plan_id uuid;
  v_due_date date;
  v_today date;
  v_plan fee_plans%rowtype;
  v_features jsonb;
  v_child_ids_raw jsonb;
  v_child_elem jsonb;
  v_child_id uuid;
  v_child_ids uuid[] := '{}';
  v_seen_children uuid[] := '{}';
  v_created int := 0;
  v_skipped int := 0;
  v_dry_run_raw jsonb;
  v_dry_run boolean;
  v_satirlar jsonb := '[]'::jsonb;
  v_kalemler jsonb;
  v_kalem_tutar numeric(12,2);
  v_toplam numeric(12,2);
  v_fa record;
  v_exists boolean;
  v_toplamlar numeric(12,2)[] := '{}';
  v_kalemler_arr jsonb[] := '{}';
  v_mevcut_arr boolean[] := '{}';
  v_idx int;
  v_invoice_id uuid;
  v_sira int;
  v_item jsonb;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapı 1: yetkisiz — G34 (K-G34-1): fees.manage. DEĞİŞMEDİ.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ───────────────────────────────
  begin
    v_plan_id := (p->>'fee_plan_id')::uuid;
    v_due_date := (p->>'due_date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_plan_id is null or v_due_date is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- G89 — dry_run (jsonb_typeof fail-closed: anahtar VARSA yalnız boolean
  -- kabul edilir; YOKSA/JSON null İSE false).
  v_dry_run_raw := p->'dry_run';
  if v_dry_run_raw is not null and jsonb_typeof(v_dry_run_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_dry_run := coalesce((p->>'dry_run')::boolean, false);

  -- "Bugün" İstanbul günü (A10 kalıbı). due_date GEÇMİŞ OLABİLİR ama
  -- bugün+2 yıldan İLERİ olamaz.
  v_today := (now() at time zone 'Europe/Istanbul')::date;
  if v_due_date > (v_today + interval '2 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_plan from fee_plans where id = v_plan_id and organization_id = v_org;
  if not found or not v_plan.is_active then
    raise exception 'plan_bulunamadi';
  end if;

  v_child_ids_raw := coalesce(p->'child_ids', '[]'::jsonb);
  if jsonb_typeof(v_child_ids_raw) is distinct from 'array'
     or jsonb_array_length(v_child_ids_raw) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  for v_child_elem in select * from jsonb_array_elements(v_child_ids_raw) loop
    begin
      v_child_id := (v_child_elem #>> '{}')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_child_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: idempotent toplu üretimin created/skipped sayacı
    -- tutarlılığı için (A9/A10 dersi AYNEN) — aynı çocuk bir çağrıda tekildir.
    if v_child_id = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child_id);

    if not exists (
      select 1 from children where id = v_child_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    v_child_ids := array_append(v_child_ids, v_child_id);
  end loop;

  -- ════════════════════════════════════════════════════════════════════
  -- G89 K3 — kalem hesabı: HER çocuk için taban ('aidat', plan.amount) +
  -- aktif fee_adjustments (is_active VE academic_year null-ya-da-plan'a
  -- eşit) → kalem listesi + toplam. dry_run VE yazma modunda ORTAK geçiş
  -- (bu döngü İÇİNDE HİÇBİR insert/audit yapılmaz — hepsi-ya-hiç güvencesi
  -- için negatiflik kontrolü döngü TAMAMLANDIKTAN SONRA, üretim
  -- döngüsünden ÖNCE ayrı bir adımda yürür). `v_kalemler` her çocuk için
  -- taban artı fee_adjustments sırasıyla birikir; 'fee_adjustment_id'
  -- taban kalemde null'dur (yalnız iç kullanım — dry_run yanıtında da
  -- döner, izlenebilirlik amaçlı).
  -- ════════════════════════════════════════════════════════════════════
  foreach v_child_id in array v_child_ids loop
    v_kalemler := jsonb_build_array(jsonb_build_object(
      'tur', 'aidat', 'ad', v_plan.name, 'tutar', v_plan.amount, 'fee_adjustment_id', null));
    v_toplam := v_plan.amount;

    for v_fa in
      select id, tur, ad, hesap, deger
      from fee_adjustments
      where child_id = v_child_id and organization_id = v_org and is_active
        and (academic_year is null or academic_year = v_plan.academic_year)
      -- K3: "taban → ek_kalem → indirim" sırası (spec). Metin sıralamasında
      -- 'ek_kalem' < 'indirim' ('e' < 'i') — bu yüzden ASC, ek_kalem'i önce
      -- getirir (DESC ile ters — düzeltme turu 1 bulgusu).
      order by tur asc, created_at
    loop
      if v_fa.tur = 'ek_kalem' then
        v_kalem_tutar := v_fa.deger;
      elsif v_fa.hesap = 'tutar' then
        v_kalem_tutar := v_fa.deger;
      else
        -- yüzde YALNIZ aidat TABANINA uygulanır — ek kaleme ASLA (K3);
        -- fee_adjustments_ek_kalem_check zaten hesap='yuzde'yi ek_kalem'de
        -- imkânsız kılar, bu dal yalnız tur='indirim' için çalışır.
        v_kalem_tutar := round(v_plan.amount * v_fa.deger / 100, 2);
      end if;

      v_kalemler := v_kalemler || jsonb_build_object(
        'tur', v_fa.tur, 'ad', v_fa.ad, 'tutar', v_kalem_tutar, 'fee_adjustment_id', v_fa.id);

      if v_fa.tur = 'indirim' then
        v_toplam := v_toplam - v_kalem_tutar;
      else
        v_toplam := v_toplam + v_kalem_tutar;
      end if;
    end loop;

    -- idempotent üretim kontrolü — dry_run'da 'mevcut', yazmada skip kararı.
    v_exists := exists (
      select 1 from invoices
      where child_id = v_child_id and fee_plan_id = v_plan_id and due_date = v_due_date
        and status <> 'cancelled' and deleted_at is null
    );

    v_toplamlar := array_append(v_toplamlar, v_toplam);
    v_kalemler_arr := array_append(v_kalemler_arr, v_kalemler);
    v_mevcut_arr := array_append(v_mevcut_arr, v_exists);

    if v_dry_run then
      v_satirlar := v_satirlar || jsonb_build_array(jsonb_build_object(
        'child_id', v_child_id, 'taban', v_plan.amount, 'kalemler', v_kalemler,
        'toplam', v_toplam, 'mevcut', v_exists));
    end if;
  end loop;

  -- dry_run: HİÇBİR insert/audit yapılmaz — yalnız önizleme döner.
  if v_dry_run then
    return jsonb_build_object('dry_run', true, 'satirlar', v_satirlar);
  end if;

  -- ── Hepsi-ya-hiç (K3): herhangi bir çocuğun toplamı negatifse HİÇBİR
  --    fatura yazılmaz. Bu kontrol tüm çocukların toplamları hesaplandıktan
  --    SONRA, üretim döngüsünden (aşağıdaki ilk insert) ÖNCE çalışır —
  --    böylece parçalı yazma (bazı çocuklar yazılıp bazıları reddedilme)
  --    İMKÂNSIZDIR. ──────────────────────────────────────────────────────
  if exists (select 1 from unnest(v_toplamlar) t where t < 0) then
    raise exception 'tutar_negatif';
  end if;

  -- ── Üretim (idempotent: status != 'cancelled' VE deleted_at is null
  --    fatura varsa ATLA) ───────────────────────────────────────────────
  for v_idx in 1..array_length(v_child_ids, 1) loop
    v_child_id := v_child_ids[v_idx];

    if v_mevcut_arr[v_idx] then
      v_skipped := v_skipped + 1;
    else
      -- exists()-kontrolü TEK BAŞINA yarış koşuluna karşı yetersiz (bkz.
      -- fee_rpc.sql'deki NOT) — kısmi unique index gerçek sigorta; bu
      -- sarmalı blok index'in ürettiği ham 23505'in sızmasını engelleyip
      -- doğru sayaca (skipped) düşürür.
      begin
        insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status)
        values (v_org, v_child_id, v_plan_id, v_due_date, v_toplamlar[v_idx], 'pending')
        returning id into v_invoice_id;

        v_sira := 0;
        for v_item in select * from jsonb_array_elements(v_kalemler_arr[v_idx]) loop
          v_sira := v_sira + 1;
          insert into invoice_items (organization_id, invoice_id, sira, tur, ad, tutar, fee_adjustment_id)
          values (v_org, v_invoice_id, v_sira, v_item->>'tur', v_item->>'ad',
                  (v_item->>'tutar')::numeric(12,2), (v_item->>'fee_adjustment_id')::uuid);
        end loop;

        v_created := v_created + 1;
      exception when unique_violation then
        v_skipped := v_skipped + 1;
      end;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.generated', 'fee_plan', v_plan_id,
          jsonb_build_object('fee_plan_id', v_plan_id, 'due_date', v_due_date,
                              'created', v_created, 'skipped', v_skipped, 'kalemli', true));

  return jsonb_build_object('created', v_created, 'skipped', v_skipped);
end;
$$;
-- ⚠ `create or replace` ACL'i SIFIRLAMAZ — mevcut hak (authenticated,
-- service_role; 20260801100000_fee_rpc.sql:330-334) KORUNUR, yeniden
-- revoke/grant YAZILMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 4. update_invoice_items(p jsonb) returns jsonb (spec K4) — elle düzeltme
--    ("bu ay servis yok"): yalnız pending + ödemesiz faturada kalem
--    listesini TÜMÜYLE değiştirir, amount yeniden hesaplanır. Üç kapı +
--    `for update` kilidi record_payment (20260825130000:439-596) kalıbı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.update_invoice_items(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_features jsonb;
  v_kalemler_raw jsonb;
  v_kalem jsonb;
  v_tur text;
  v_ad text;
  v_tutar numeric(12,2);
  v_aidat_var boolean := false;
  v_yeni_amount numeric(12,2) := 0;
  v_eski_amount numeric(12,2);
  v_sira int;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_invoice_id := (p->>'invoice_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kalem listesi biçimi — jsonb_typeof fail-closed (coalesce YOK,
  -- `not in (select` YASAK kuralının aynı ailesi: sessiz geçiş yerine
  -- AÇIKÇA reddedilir). 1-20 kalem, en az bir 'aidat'.
  v_kalemler_raw := p->'kalemler';
  if v_kalemler_raw is null or jsonb_typeof(v_kalemler_raw) <> 'array'
     or jsonb_array_length(v_kalemler_raw) < 1 or jsonb_array_length(v_kalemler_raw) > 20 then
    raise exception 'gecersiz_girdi';
  end if;

  for v_kalem in select * from jsonb_array_elements(v_kalemler_raw) loop
    if jsonb_typeof(v_kalem) <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_tur := v_kalem->>'tur';
    if v_tur is null or v_tur not in ('aidat', 'indirim', 'ek_kalem') then
      raise exception 'gecersiz_girdi';
    end if;

    v_ad := v_kalem->>'ad';
    if v_ad is null or char_length(v_ad) < 1 or char_length(v_ad) > 80 then
      raise exception 'gecersiz_girdi';
    end if;

    if jsonb_typeof(v_kalem->'tutar') <> 'number' then
      raise exception 'gecersiz_girdi';
    end if;
    v_tutar := (v_kalem->>'tutar')::numeric(12,2);
    if v_tutar < 0 or v_tutar > 1000000 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_tur = 'aidat' then
      v_aidat_var := true;
    end if;
  end loop;

  if not v_aidat_var then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE — record_payment/cancel_invoice ile AYNI TOCTOU sınıfı:
  -- kilit olmadan iki eşzamanlı çağrı aynı fatura üzerinde çakışabilir.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- K4: yalnız pending + ödemesiz fatura düzenlenebilir (iptal_edilemez'in ikizi).
  if v_invoice.status <> 'pending'
     or exists (select 1 from payments where invoice_id = v_invoice_id) then
    raise exception 'duzenlenemez';
  end if;

  v_eski_amount := v_invoice.amount;

  select coalesce(sum(
           case when (e->>'tur') = 'indirim' then -(e->>'tutar')::numeric(12,2)
                else (e->>'tutar')::numeric(12,2) end), 0)
    into v_yeni_amount
  from jsonb_array_elements(v_kalemler_raw) e;

  -- Üst sınır → gecersiz_girdi (veri hatası); 0 ya da altı → tutar_negatif
  -- (generate_invoices'taki aynı istisna adıyla simetrik — K4).
  if v_yeni_amount > 1000000 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_yeni_amount <= 0 then
    raise exception 'tutar_negatif';
  end if;

  delete from invoice_items where invoice_id = v_invoice_id and organization_id = v_org;

  v_sira := 0;
  for v_kalem in select * from jsonb_array_elements(v_kalemler_raw) loop
    v_sira := v_sira + 1;
    insert into invoice_items (organization_id, invoice_id, sira, tur, ad, tutar)
    values (v_org, v_invoice_id, v_sira, v_kalem->>'tur', v_kalem->>'ad',
            (v_kalem->>'tutar')::numeric(12,2));
  end loop;

  update invoices set amount = v_yeni_amount where id = v_invoice_id and organization_id = v_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.items_updated', 'invoice', v_invoice_id,
          jsonb_build_object('invoice_id', v_invoice_id, 'eski_tutar', v_eski_amount,
                              'yeni_tutar', v_yeni_amount, 'kalem_adedi', jsonb_array_length(v_kalemler_raw)));

  return jsonb_build_object('amount', v_yeni_amount);
end;
$$;

revoke all on function public.update_invoice_items(jsonb) from public, anon, authenticated;
grant execute on function public.update_invoice_items(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 5. save_fee_adjustment(p jsonb) returns uuid / delete_fee_adjustment(p jsonb)
--    (spec K1) — üç kapı record_payment kalıbı AYNEN; tüm sınırlar SQL'de
--    BAĞIMSIZ doğrulanır (istemci zod şeması güvenlik sınırı DEĞİLDİR).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_fee_adjustment(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_child_id uuid;
  v_adj_id uuid;
  v_features jsonb;
  v_tur text;
  v_ad text;
  v_hesap text;
  v_deger numeric(12,2);
  v_academic_year text;
  v_is_active boolean;
  v_note text;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_child_id := (p->>'child_id')::uuid;
    v_adj_id := nullif(p->>'fee_adjustment_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_child_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Çocuk org-içi VE silinmemiş olmalı (başka org'un çocuğu → gecersiz_girdi
  -- — bilgi sızdırmaz, bulunamadi ile karıştırılmaz).
  if not exists (
    select 1 from children where id = v_child_id and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_tur := p->>'tur';
  if v_tur is null or v_tur not in ('indirim', 'ek_kalem') then
    raise exception 'gecersiz_girdi';
  end if;

  v_ad := trim(coalesce(p->>'ad', ''));
  if v_ad = '' or length(v_ad) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  v_hesap := p->>'hesap';
  if v_hesap is null or v_hesap not in ('yuzde', 'tutar') then
    raise exception 'gecersiz_girdi';
  end if;

  -- K1: ek_kalem YALNIZ tutar bazlı (fee_adjustments_ek_kalem_check'in
  -- RPC seviyesindeki net hata mesajı — CHECK ihlali 23514 sızdırmaz).
  if v_tur = 'ek_kalem' and v_hesap <> 'tutar' then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_deger := (p->>'deger')::numeric(12,2);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_deger is null or v_deger <= 0 or v_deger > 1000000 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_hesap = 'yuzde' and v_deger > 100 then
    raise exception 'gecersiz_girdi';
  end if;

  v_academic_year := nullif(trim(coalesce(p->>'academic_year', '')), '');
  if v_academic_year is not null and v_academic_year !~ '^[0-9]{4}-[0-9]{4}$' then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_is_active := coalesce((p->>'is_active')::boolean, true);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_adj_id is not null and not exists (
    select 1 from fee_adjustments where id = v_adj_id and organization_id = v_org
  ) then
    raise exception 'bulunamadi';
  end if;

  if v_adj_id is null then
    insert into fee_adjustments (organization_id, child_id, tur, ad, hesap, deger, academic_year, is_active, note, created_by)
    values (v_org, v_child_id, v_tur, v_ad, v_hesap, v_deger, v_academic_year, v_is_active, v_note, auth.uid())
    returning id into v_adj_id;
  else
    update fee_adjustments set
      child_id = v_child_id,
      tur = v_tur,
      ad = v_ad,
      hesap = v_hesap,
      deger = v_deger,
      academic_year = v_academic_year,
      is_active = v_is_active,
      note = v_note
    where id = v_adj_id and organization_id = v_org;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'fee_adjustment.saved', 'fee_adjustment', v_adj_id,
          jsonb_build_object('child_id', v_child_id, 'tur', v_tur, 'hesap', v_hesap,
                              'deger', v_deger, 'academic_year', v_academic_year));

  return v_adj_id;
end;
$$;

revoke all on function public.save_fee_adjustment(jsonb) from public, anon, authenticated;
grant execute on function public.save_fee_adjustment(jsonb) to authenticated;

create or replace function public.delete_fee_adjustment(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_adj_id uuid;
  v_features jsonb;
  v_adj fee_adjustments%rowtype;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_adj_id := (p->>'fee_adjustment_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_adj_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_adj from fee_adjustments where id = v_adj_id and organization_id = v_org;
  if not found then
    raise exception 'bulunamadi';
  end if;

  delete from fee_adjustments where id = v_adj_id and organization_id = v_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'fee_adjustment.deleted', 'fee_adjustment', v_adj_id,
          jsonb_build_object('child_id', v_adj.child_id, 'tur', v_adj.tur));
end;
$$;

revoke all on function public.delete_fee_adjustment(jsonb) from public, anon, authenticated;
grant execute on function public.delete_fee_adjustment(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 6. get_registration_form_data(p jsonb) `create or replace` (spec K5) —
--    taban 20260912120000_g46_get_registration_form_data.sql:16-253
--    BİREBİR; YENİ: `pl` lateral'ine `academic_year`, `ucret` nesnesine
--    `duzeltmeler`. Gövdenin GERİ KALANI (roster/rıza/sağlık/veli/kardeş
--    blokları) DEĞİŞMEDİ.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_registration_form_data(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org       uuid;
  v_form      text := nullif(btrim(p->>'form'), '');
  v_ids_raw   jsonb := p->'child_ids';
  v_ids       uuid[];
  v_role      text;
  v_yil       text := public.aktif_egitim_yili();
  v_yil_bas   date;
  v_yil_son   date;
  v_sozlesme  boolean;
  v_saglik    boolean;
  v_aktif_saglik_surum text;
  v_okul      jsonb;
  v_ozel      jsonb;
  v_cocuklar  jsonb;
begin
  -- KAPI 1: biçim
  if v_ids_raw is null or jsonb_typeof(v_ids_raw) <> 'array'
     or jsonb_array_length(v_ids_raw) < 1 or jsonb_array_length(v_ids_raw) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    select array_agg(distinct e.value::uuid) into v_ids
    from jsonb_array_elements_text(v_ids_raw) e;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_form is null
     or v_form not in ('acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi') then
    raise exception 'gecersiz_girdi';
  end if;
  v_sozlesme := (v_form = 'veli-sozlesmesi');
  v_saglik   := (v_form = 'ogrenci-bilgi-formu');

  -- KAPI 2: rol (E3) — sözleşme owner/admin, diğer ikisi documents.manage.
  v_role := coalesce(public.current_role(v_org), '');
  if v_sozlesme then
    if not public.role_can(v_role, 'org.admin') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- KAPI 3: abonelik
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: roster — istenen HER çocuk çağıranın görebildiği kümede olmalı (E9, fail-closed).
  if exists (
    select 1 from unnest(v_ids) as istenen(id)
    where not exists (
      select 1 from children c
      where c.id = istenen.id
        and c.organization_id = v_org
        and c.deleted_at is null
        and c.location_id in (select public.current_location_ids(v_org))
        and (v_role <> 'teacher' or c.id in (select public.current_teacher_child_ids()))
    )
  ) then
    raise exception 'bulunamadi';
  end if;

  -- Eğitim yılı penceresi: aktif_egitim_yili() Ağustos eşiğiyle aynı (1 Ağu – 31 Tem).
  v_yil_bas := make_date(split_part(v_yil, '-', 1)::int, 8, 1);
  v_yil_son := make_date(split_part(v_yil, '-', 2)::int, 7, 31);

  -- Aktif sağlık rıza metni sürümü (EF index.ts:338-346 ile aynı sıralama).
  select lt.surum into v_aktif_saglik_surum
  from legal_texts lt
  where lt.organization_id = v_org and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select jsonb_build_object(
           'ad', o.name, 'telefon', o.phone, 'adres', o.address, 'sehir', o.city, 'logo_url', o.logo_url)
  into v_okul
  from organizations o where o.id = v_org;

  if v_sozlesme then
    select jsonb_build_object('surum', ct.surum, 'icerik', ct.icerik, 'yayinlandi_at', ct.yayinlandi_at)
    into v_ozel
    from contract_terms ct
    where ct.organization_id = v_org
    order by ct.yayinlandi_at desc, ct.id desc
    limit 1;
  end if;

  select coalesce(jsonb_agg(x.cocuk order by x.soyad, x.ad), '[]'::jsonb)
  into v_cocuklar
  from (
    select c.last_name as soyad, c.first_name as ad,
      jsonb_build_object(
        'id', c.id,
        'ad', c.first_name,
        'soyad', c.last_name,
        'dogum_tarihi', c.birth_date,
        'cinsiyet', c.gender,
        'sinif', k.name,
        'kayit_tarihi', c.enrollment_date,
        'gelis_donus', case when c.service_route_id is not null then 'servis' else 'aile' end,
        'servis_guzergahi', sr.name,
        'ozel_egitim', c.special_education,
        'veliler', (
          select coalesce(jsonb_agg(
            jsonb_build_object(
              'id', g.id,
              'ad_soyad', g.full_name,
              'yakinlik', cg.relation,
              'birincil', cg.is_primary,
              'yasal_temsilci', cg.is_legal_representative,
              'acil_sira', case when cg.is_emergency_contact then cg.emergency_priority else null end,
              'telefon', g.phone,
              'eposta', g.email,
              'adres', g.address,
              'meslek', g.occupation)
            || case when v_sozlesme then jsonb_build_object('tckn', g.national_id) else '{}'::jsonb end
            order by cg.is_primary desc, cg.emergency_priority nulls last, g.full_name), '[]'::jsonb)
          from child_guardians cg
          join guardians g on g.id = cg.guardian_id and g.deleted_at is null
          where cg.child_id = c.id and cg.organization_id = v_org
        ),
        'teslim_yetkilileri', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', cc.name, 'yakinlik', cc.relationship, 'telefon', cc.phone)
            order by cc.can_pickup desc, cc.created_at), '[]'::jsonb)
          from child_contacts cc
          where cc.child_id = c.id and cc.organization_id = v_org and cc.status = 'approved'
        ),
        'kardesler', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', k2.first_name || ' ' || k2.last_name,
                               'dogum_yili', extract(year from k2.birth_date)::int)
            order by k2.birth_date), '[]'::jsonb)
          from children k2
          where k2.organization_id = v_org and k2.deleted_at is null and k2.status = 'active'
            and k2.id <> c.id
            and exists (
              select 1
              from child_guardians a
              join child_guardians b on b.guardian_id = a.guardian_id
              where a.child_id = c.id and b.child_id = k2.id
                and a.organization_id = v_org and b.organization_id = v_org)
        )
      )
      || saglik.j
      || case
           when not v_sozlesme then '{}'::jsonb
           when fat.adet = 0 and pl.id is null then jsonb_build_object('ucret', null)
           else jsonb_build_object('ucret', jsonb_build_object(
             'plan', case when pl.id is null then null
                          else jsonb_build_object('ad', pl.name, 'tutar', pl.amount,
                                                  'para_birimi', pl.currency, 'donem', pl.period) end,
             'aylik', case when pl.period = 'monthly' then pl.amount else null end,
             'taksitler', fat.taksitler,
             'toplam', fat.toplam,
             -- G89 K5: çocuğun aktif kalıcı tanımları (yıl penceresine uyan).
             'duzeltmeler', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'tur', fa.tur, 'ad', fa.ad, 'hesap', fa.hesap, 'deger', fa.deger)
                        -- K3 sırasıyla tutarlı: ek_kalem önce (bkz. generate_invoices'taki
                        -- aynı düzeltme, ASC — 'ek_kalem' < 'indirim' metin sıralamasında).
                        order by fa.tur asc, fa.created_at)
               from fee_adjustments fa
               where fa.child_id = c.id and fa.organization_id = v_org and fa.is_active
                 and (fa.academic_year is null or fa.academic_year = pl.academic_year)
             ), '[]'::jsonb)))
         end as cocuk
    from children c
    left join classes k on k.id = c.class_id and k.deleted_at is null
    left join service_routes sr on sr.id = c.service_route_id
    -- Sağlık bloğu (E2): yalnız ÖBF; durum yok/bayat/gecerli; 'gecerli' dışında alanlar NULL.
    cross join lateral (
      select case when not v_saglik then '{}'::jsonb else coalesce(
        (select case
                  when v_aktif_saglik_surum is not null and cs.text_version <> v_aktif_saglik_surum
                    then jsonb_build_object('saglik_riza_durumu', 'bayat', 'saglik', null)
                  else jsonb_build_object('saglik_riza_durumu', 'gecerli', 'saglik',
                    (select jsonb_build_object(
                       'kan_grubu', hp.blood_type,
                       'alerjiler', coalesce(to_jsonb(hp.allergies), '[]'::jsonb),
                       'alerji_notu', hp.allergy_notes,
                       'hastaliklar', coalesce(to_jsonb(hp.illnesses), '[]'::jsonb),
                       'diyet_notu', hp.diet_notes,
                       'ilac_notu', hp.medication_notes,
                       'acil_notu', hp.emergency_notes,
                       'ozel_durum', hp.special_condition)
                     from child_health_profiles hp
                     where hp.child_id = c.id and hp.organization_id = v_org))
                end
           from consents cs
          where cs.organization_id = v_org and cs.subject_type = 'child' and cs.subject_id = c.id
            and cs.consent_type = 'health_data' and cs.revoked_at is null
          order by cs.granted_at desc
          limit 1),
        jsonb_build_object('saglik_riza_durumu', 'yok', 'saglik', null)) end as j
    ) saglik
    -- Ücret planı (E10): eğitim yılı penceresindeki faturaların en çok bağlandığı plan.
    -- G89: fp.academic_year eklendi (duzeltmeler'in yıl penceresi eşlemesi için).
    left join lateral (
      select fp.id, fp.name, fp.amount, fp.currency, fp.period, fp.academic_year
      from fee_plans fp
      where fp.id = (
        select i2.fee_plan_id
        from invoices i2
        where i2.child_id = c.id and i2.organization_id = v_org and i2.deleted_at is null
          and i2.status <> 'cancelled' and i2.due_date between v_yil_bas and v_yil_son
          and i2.fee_plan_id is not null
        group by i2.fee_plan_id
        order by count(*) desc, i2.fee_plan_id
        limit 1)
    ) pl on v_sozlesme
    -- Taksitler (E10): GROUP BY YOK → fatura yoksa da tek satır (adet 0) döner.
    cross join lateral (
      select count(i.id)::int as adet,
             coalesce(jsonb_agg(
               jsonb_build_object('vade', i.due_date, 'tutar', i.amount, 'durum', i.status)
               order by i.due_date), '[]'::jsonb) as taksitler,
             coalesce(sum(i.amount), 0) as toplam
      from invoices i
      where v_sozlesme and i.child_id = c.id and i.organization_id = v_org and i.deleted_at is null
        and i.status <> 'cancelled' and i.due_date between v_yil_bas and v_yil_son
    ) fat
    where c.id = any(v_ids) and c.organization_id = v_org and c.deleted_at is null
  ) x;

  return jsonb_build_object(
           'form', v_form,
           'uretim_tarihi', (now() at time zone 'Europe/Istanbul')::date,
           'egitim_yili', v_yil,
           'okul', v_okul,
           'cocuklar', v_cocuklar)
         || case when v_sozlesme then jsonb_build_object('sozlesme_ozel_hususlar', v_ozel)
                 else '{}'::jsonb end;
end;
$$;
-- ⚠ `create or replace` ACL'i SIFIRLAMAZ — mevcut hak (authenticated,
-- service_role; 20260912120000_g46_get_registration_form_data.sql:255-256)
-- KORUNUR, yeniden revoke/grant YAZILMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_audit_actions(): 32 → 35 anahtar. Taban 20260924130000_g88_
--    ice_aktarma_servis_aidat.sql:891-930'un BİREBİR kopyası — önceki 32
--    anahtarın sırası/yazımı AYNEN, sona 3 yeni eylem eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export',
    'plan.created',
    'plan.activated',
    'plan.deactivated',
    'org.created',
    'plan.deleted',
    'trial_email.retried',
    'staff_member.imported',
    'parent.invited_bulk',
    'fee_adjustment.saved',
    'fee_adjustment.deleted',
    'invoice.items_updated'
  ]::text[];
$$;
-- ⚠ A8 (kart): `create or replace` ACL'i SIFIRLAMAZ — mevcut hak
-- (authenticated; 20260924130000_g88_ice_aktarma_servis_aidat.sql:932-933)
-- KORUNUR, yeniden revoke/grant YAZILMAZ (düzeltme turu 1 bulgusu —
-- generate_invoices/get_registration_form_data ile AYNI kalıp).
