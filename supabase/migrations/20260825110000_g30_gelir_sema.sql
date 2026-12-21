-- G30 Faz 5/A — `incomes` (aidat DIŞI okul gelirleri) şeması + save_income/
-- delete_income DEFINER RPC'leri. Kaynak: docs/plans/30-tema-v2.md §5/A +
-- design_handoff_tema_v2/IMPLEMENTATION_PLAN.md Faz 5/2. DDL/RLS/RPC kalıbı
-- `20260806180000_gider_sema.sql` (expenses) + `20260812120000_g20_lokasyon_
-- rpc_damga.sql:67-186` (lokasyon damgalı SON gövde) İKİZİDİR.
--
-- TASARIM KARARI 1 (AİDAT BU TABLOYA GİRMEZ — çift sayım kapısı): aidat
-- geliri `payments` tablosunda ZATEN duruyor ve `get_finance_summary`
-- `toplam_gelir`i oradan hesaplıyor (20260812170000:148-156). `incomes`'a bir
-- 'aidat' kategorisi eklenseydi aynı para İKİ KEZ sayılırdı. Bu yüzden
-- 'aidat' CHECK listesinde YOKTUR ve RPC kapısında da yoktur; analitikteki
-- "Aidat (otomatik)" satırı Migration 2'de `payments`'tan TÜRETİLİR
-- (yazılmaz, kopyalanmaz, trigger'la çoğaltılmaz).
--
-- TASARIM KARARI 2 (belge alanları ZORUNLU — expenses'tan FARKLI duruş):
-- `document_type`/`document_no` bu tabloda `not null` DOĞAR (geçmiş satır
-- yok). expenses'ta aynı kolonlar nullable eklenir (Migration 2, geriye
-- dönük veri var). Tür listesi text+CHECK — repoda Postgres enum tipi HİÇ
-- kullanılmıyor; kullanıcıya görünen etiketler @shared/finance label map'ten.
--
-- TASARIM KARARI 3 (soft-delete): expenses TASARIM KARARI 3 AYNEN — finansal
-- kayıt hard-delete EDİLMEZ, `deleted_at` RLS policy'sinin İÇİNDE filtrelenir.
--
-- TASARIM KARARI 4 (audit diff İSTİSNASI): expenses TASARIM KARARI 4 AYNEN —
-- diff `amount`+`category` TAŞIR, `description` ve `document_no` TAŞIMAZ
-- (belge numarası serbest metin; denetim izi için tutar+kategori yeter).
--
-- TASARIM KARARI 5 (kategori iki katmanlı): RPC `not in (...)` ile temiz
-- `gecersiz_girdi` fırlatır; tablo CHECK'i YEDEK savunma hattıdır. Liste
-- @shared/finance INCOME_CATEGORY_SLUGS İLE BİREBİR.
--
-- GERİ ALMA:
--   drop function if exists public.delete_income(uuid, uuid);
--   drop function if exists public.save_income(uuid, uuid, jsonb);
--   drop table if exists public.incomes;   -- policy/trigger/index birlikte düşer

create table incomes (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null,
  description text not null,
  amount numeric(12,2) not null,
  category text not null,
  income_date date not null,
  document_type text not null,
  document_no text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint incomes_org_id_unique unique (organization_id, id),
  constraint incomes_organization_id_location_id_fkey
    foreign key (organization_id, location_id) references locations (organization_id, id),
  constraint incomes_category_check check (
    category in ('bagis', 'kermes-oab', 'etkinlik', 'diger')
  ),
  constraint incomes_document_type_check check (
    document_type in ('fatura', 'makbuz', 'dekont')
  ),
  constraint incomes_document_no_check check (
    char_length(btrim(document_no)) between 1 and 50
  ),
  constraint incomes_amount_check check (amount > 0 and amount <= 999999.99)
);

create index on incomes (organization_id);
create index incomes_org_date_idx on incomes (organization_id, income_date) where deleted_at is null;

create trigger set_updated_at before update on public.incomes
  for each row execute function public.set_updated_at();

create trigger set_location_default before insert on public.incomes
  for each row execute function public.set_location_id_default();

alter table incomes enable row level security;

create policy "incomes_admin_select" on incomes
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'expense.manage')
    and deleted_at is null
    and location_id in (select public.current_location_ids(organization_id))
  );

-- ⚠ G25 Faz 2 ZORUNLULUĞU (20260817110000_g25_mfa_aal_politika.sql:26-31):
-- o migration'dan SONRA açılan HER yeni RLS'li tablo KENDİ `mfa_aal2_kapisi`
-- RESTRICTIVE politikasını eklemek ZORUNDADIR — bekçi (66_mfa_aal_politika.
-- sql M1, kör-tarama assert) bunu dinamik olarak zorlar, eklenmezse o
-- MEVCUT test dosyası (bu migration'dan bağımsız) KIRILIR. Gövde
-- 20260820100000_g26_saklama_sema.sql:97-103 ile BİREBİR.
create policy mfa_aal2_kapisi on public.incomes
  as restrictive
  to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Yazma policy'si YOK — tek yazma yolu aşağıdaki save_income/delete_income
-- DEFINER RPC'leridir (expenses'ın DEFINER-yalnız-yazma duruşu AYNEN).
revoke all on table public.incomes from public, anon;
revoke all on table public.incomes from authenticated;
grant select on table public.incomes to authenticated;
grant all    on table public.incomes to service_role;

-- ════════════════════════════════════════════════════════════════════
-- save_income — kaynak: save_expense (20260812120000_g20_lokasyon_rpc_
-- damga.sql:67-186), kapı sırası BİREBİR (rol → abonelik → girdi → durum).
-- amount fail-closed TEK koşul: `v_amount_raw is null` (anahtar EKSİK —
-- p_data->'amount' SQL NULL döner) VEYA `jsonb_typeof(v_amount_raw) <>
-- 'number'` (JSON açık `null` DAHİL — typeof('null'::jsonb)='null').
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_income(
  p_org uuid,
  p_income uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_data->>'description', ''));
  v_category text := p_data->>'category';
  v_amount_raw jsonb := p_data->'amount';
  v_amount numeric(12,2);
  v_income_date_text text := p_data->>'incomeDate';
  v_income_date date;
  v_document_type text := p_data->>'documentType';
  v_document_no text := trim(coalesce(p_data->>'documentNo', ''));
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_existing incomes%rowtype;
  v_income_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — expense.manage (owner/admin/accounting, K-A6).
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_expense'in abonelik_yok bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_description = '' or length(v_description) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kategori (TASARIM KARARI 5): sabit liste, 'aidat' YOK (K-A1).
  if v_category is null or v_category not in ('bagis', 'kermes-oab', 'etkinlik', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;

  -- amount: ZORUNLU alan — fail-closed simetrik kalıp (hem eksik anahtar hem
  -- JSON açık null aynı dalda yakalanır).
  if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  v_amount := (p_data->>'amount')::numeric(12,2);
  if v_amount <= 0 or v_amount > 999999.99 then
    raise exception 'gecersiz_girdi';
  end if;

  -- incomeDate: ham 22007/22008 hatası sızdırmadan ÖNCE exception bloğu
  -- (record_payment'ın paid_at ayrıştırma kalıbı AYNEN).
  if v_income_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_income_date := v_income_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format
            or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- Belge alanları (TASARIM KARARI 2 — RPC kapısında ZORUNLU, K-A2). Belge
  -- kapısı KAPI 3'ün SONUNDA — save_expense ikizi İLE AYNI gerekçe: erken
  -- konumda amount/tarih kapılarını hedefleyen negatif testler AYNI hata
  -- koduyla ama YANLIŞ sebeple yeşil kalırdı.
  if v_document_type is null or v_document_type not in ('fatura', 'makbuz', 'dekont') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_document_no = '' or length(v_document_no) > 50 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Lokasyon damgası (OPSİYONEL): verilmezse null bırakılır ve
  -- `set_location_id_default()` trigger'ı türetir; verilirse çağıranın
  -- erişim kümesinde olmak ZORUNDA.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if v_location_id not in (select public.current_location_ids(p_org)) then
      raise exception 'yetkisiz';
    end if;
  end if;

  if p_income is null then
    insert into incomes (organization_id, description, amount, category, income_date,
                         document_type, document_no, location_id)
    values (p_org, v_description, v_amount, v_category, v_income_date,
            v_document_type, v_document_no, v_location_id)
    returning id into v_income_id;
  else
    -- Update modunda satır org'a ait değilse/silikse gecersiz_girdi — FOR
    -- UPDATE ile satır kilidi (save_expense emsali AYNEN). K-A4: bu dal
    -- UI'dan hiç çağrılmıyor bugün ama hazır durur, testlidir.
    select * into v_existing from incomes
     where id = p_income and organization_id = p_org and deleted_at is null
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update incomes
       set description = v_description,
           amount = v_amount,
           category = v_category,
           income_date = v_income_date,
           document_type = v_document_type,
           document_no = v_document_no,
           location_id = coalesce(v_location_id, location_id)
     where id = p_income and organization_id = p_org;

    v_income_id := p_income;
  end if;

  -- Audit (TASARIM KARARI 4 — İSTİSNA): diff amount+category TAŞIR
  -- (description ve document_no YİNE YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'income.saved', 'income', v_income_id,
          jsonb_build_object('income_id', v_income_id, 'amount', v_amount, 'category', v_category));

  return v_income_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- delete_income — kaynak: delete_expense (20260812140000_g20_lokasyon_
-- yetki.sql:716+). Soft-delete (TASARIM KARARI 3) — finansal kayıt yok
-- edilmez.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.delete_income(p_org uuid, p_income uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_income incomes%rowtype;
begin
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi — DELETED_AT filtresi YOK (silik satırı da
  -- BULABİLMEK gerekir: id/org yanlışsa gecersiz_girdi, id/org doğru ama
  -- zaten silikse gecersiz_durum — delete_expense kalıbı AYNEN).
  select * into v_income from incomes
   where id = p_income and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_income.deleted_at is not null then
    raise exception 'gecersiz_durum';
  end if;

  update incomes set deleted_at = now() where id = p_income and organization_id = p_org;

  -- Audit (TASARIM KARARI 4 — İSTİSNA, save_income İLE AYNI gerekçe): diff
  -- amount+category (SİLİNMEDEN ÖNCEKİ değerler — v_income zaten FOR UPDATE
  -- ile okundu).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'income.deleted', 'income', p_income,
          jsonb_build_object('income_id', p_income, 'amount', v_income.amount,
                             'category', v_income.category));
end;
$$;

revoke execute on function public.save_income(uuid, uuid, jsonb) from public;
revoke execute on function public.save_income(uuid, uuid, jsonb) from anon;
revoke execute on function public.save_income(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.save_income(uuid, uuid, jsonb) to authenticated, service_role;

revoke execute on function public.delete_income(uuid, uuid) from public;
revoke execute on function public.delete_income(uuid, uuid) from anon;
revoke execute on function public.delete_income(uuid, uuid) from authenticated;
grant  execute on function public.delete_income(uuid, uuid) to authenticated, service_role;
