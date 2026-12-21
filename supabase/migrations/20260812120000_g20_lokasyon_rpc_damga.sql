-- G20 Faz 3a — Katman A'ya INSERT yapan 10 SECURITY DEFINER RPC'sine
-- `location_id` damgası + damga yetki doğrulaması + MEB takviminin kurum-
-- geneli görünürlüğü (S4). Ortak kural (10 RPC'nin HEPSİNDE aynı): lokasyon
-- girdisi OPSİYONELDİR — verilmezse null bırakılır ve Faz 2'nin
-- `set_location_id_default()` BEFORE INSERT trigger'ı türetir (tek
-- lokasyonlu okulda ve mevcut 47 pgTAP dosyasında davranış DEĞİŞMEZ);
-- verilirse çağıranın `current_location_ids(org)` erişim kümesinde OLMAK
-- ZORUNDADIR, değilse `yetkisiz`. Damga kapısı mevcut TÜM kapılardan (ÜÇ
-- KAPI: rol → abonelik → girdi) SONRA, INSERT/UPDATE'ten HEMEN ÖNCE gelir —
-- sıra bozulmaz (mevcut negatif testlerin beklediği hata kodları değişmesin
-- diye).
--
-- Üç RPC ortak kuraldan SAPAR (gerekçeleri fonksiyon içinde TASARIM KARARI
-- yorumu olarak yazılı):
--   • record_payment  — yeni jsonb anahtarı YOK, damga faturadan (v_invoice.
--     location_id) TÜRETİLİR; damga kapısı yine uygulanır.
--   • import_meb_event (S4) — MEB takvimi kurum geneli ORTAK içeriktir
--     (kullanıcı kararı): damga org'un deterministik ilk lokasyonuna
--     (Faz 2 backfill'iyle BİREBİR AYNI ifade) yazılır, damga KAPISI YOK —
--     erişim `events_select`'teki `meb_key is not null` muafiyetiyle zaten
--     herkese açık.
--   • import_teachers_to_staff (S3) — damga öğretmenin KENDİ user_locations
--     atamasından türetilir, damga KAPISI YOK (döngü idempotent/toplu, tek-
--     tek yetki denetimi anlamsız — çağıran zaten staff.manage'ten geçti).
--
-- Kaynak: G20 Faz 3a görev kartı (Opus). Kapı sırası/hata kodları/audit
-- satırları/`FOR UPDATE` kilitleri/idempotency mantığı HİÇBİRİ değişmedi —
-- yalnız lokasyon damgası + damga kapısı eklendi. Commit'lenmiş migration'lar
-- geriye dönük DÜZENLENMEDİ (yerleşik kural, `20260806100000_evrak_grant_
-- duzeltme.sql:11-16`) — her RPC burada YENİ bir `create or replace function`
-- ile yeniden tanımlanıyor.
--
-- GERİ ALMA:
--   Her RPC için önceki (lokasyon damgasız) tanım aşağıdaki dosya:satırdadır
--   — oradan `create or replace function` ile geri yükle:
--     save_expense              20260808150000_merkez_rpc_operasyon.sql:1909-2010
--     save_fee_plan              20260808150000_merkez_rpc_operasyon.sql:2506-2630
--     save_lottery               20260808140000_merkez_rpc_kura.sql:629-817
--     save_application           20260808140000_merkez_rpc_kura.sql:392-627
--     save_staff_member          20260808150000_merkez_rpc_operasyon.sql:1233-1375
--     save_service_route         20260808150000_merkez_rpc_operasyon.sql:1498-1627
--     record_payment             20260808130000_merkez_rpc_uyelik.sql:732-870
--     import_meb_event           20260808130000_merkez_rpc_uyelik.sql:1226-1286
--     import_teachers_to_staff   20260808150000_merkez_rpc_operasyon.sql:1424-1490
--   log_communication İSTİSNA — bu migration'da DROP+CREATE ile 7 parametreli
--   yeni imza eklendi (eski 6 parametreli fonksiyon YOKTU, aynı fonksiyon
--   genişledi); geri almak için:
--     drop function if exists public.log_communication(uuid, text, text, text, text, int, uuid);
--     create or replace function public.log_communication(
--       p_org uuid, p_type text, p_action text, p_title text, p_target text, p_count int
--     ) ... (gövde AYNEN 20260808150000_merkez_rpc_operasyon.sql:1158-1226);
--     revoke execute on function public.log_communication(uuid, text, text, text, text, int, uuid) from public;
--     grant execute on function public.log_communication(uuid, text, text, text, text, int) to authenticated, service_role;
--   events_select — Faz 2 gövdesine (`20260812110000_g20_lokasyon_rls.sql:436-442`) dön:
--     drop policy "events_select" on events;
--     create policy "events_select" on events
--       for select using (
--         organization_id in (select public.current_org_ids())
--         and ( coalesce(public.current_role(organization_id), '') = 'parent'
--               or location_id in (select public.current_location_ids(organization_id)) )
--       );

-- ════════════════════════════════════════════════════════════════════
-- 1. save_expense — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1909
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_expense(
  p_org uuid,
  p_expense uuid,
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
  v_expense_date_text text := p_data->>'expenseDate';
  v_expense_date date;
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_existing expenses%rowtype;
  v_expense_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin gider kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_service_route'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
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

  -- Kategori (TASARIM KARARI 5): sabit liste, @shared/finance
  -- EXPENSE_CATEGORY_SLUGS İLE BİREBİR.
  if v_category is null or v_category not in (
    'mutfak-gida', 'kirtasiye-egitim', 'fatura-kira', 'personel-maas',
    'temizlik-hijyen', 'bakim-onarim', 'diger'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- amount: ZORUNLU alan — fail-closed simetrik kalıp (TASARIM KARARI 6).
  if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  v_amount := (p_data->>'amount')::numeric(12,2);
  if v_amount <= 0 or v_amount > 999999.99 then
    raise exception 'gecersiz_girdi';
  end if;

  -- expenseDate: ham 22007/22008 hatası sızdırmadan ÖNCE exception bloğu
  -- (record_payment'ın paid_at ayrıştırma kalıbı AYNEN).
  if v_expense_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_expense_date := v_expense_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- G20 Faz 3a — lokasyon damgası. `locationId` OPSİYONEL: verilmezse null
  -- bırakılır ve `set_location_id_default()` trigger'ı türetir; verilirse
  -- çağıranın erişim kümesinde olmak ZORUNDA.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_location_id := null;
  end if;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  if p_expense is null then
    insert into expenses (organization_id, description, amount, category, expense_date, location_id)
    values (p_org, v_description, v_amount, v_category, v_expense_date, v_location_id)
    returning id into v_expense_id;
  else
    -- Update modunda satır org'a ait değilse/silikse gecersiz_girdi — FOR
    -- UPDATE ile satır kilidi (save_service_route emsali AYNEN).
    select * into v_existing from expenses
     where id = p_expense and organization_id = p_org and deleted_at is null
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update expenses
       set description = v_description,
           amount = v_amount,
           category = v_category,
           expense_date = v_expense_date,
           location_id = coalesce(v_location_id, location_id)
     where id = p_expense and organization_id = p_org;

    v_expense_id := p_expense;
  end if;

  -- Audit (TASARIM KARARI 4 — İSTİSNA): diff amount+category TAŞIR
  -- (description YİNE YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.saved', 'expense', v_expense_id,
          jsonb_build_object('expense_id', v_expense_id, 'amount', v_amount, 'category', v_category));

  return v_expense_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. save_fee_plan — kaynak: 20260808150000_merkez_rpc_operasyon.sql:2506
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_fee_plan(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_plan_id uuid;
  v_is_create boolean;
  v_features jsonb;
  v_name text;
  v_amount numeric(12,2);
  v_period text;
  v_academic_year text;
  v_is_active boolean;
  v_location_id uuid;
begin
  -- Yalnız organization_id kapılardan ÖNCE ayrıştırılır (kapıların KENDİSİ
  -- buna ihtiyaç duyar). fee_plan_id (ve altındaki tüm alanlar) BİLEREK
  -- kapılardan SONRAYA taşındı — hakemlik düzeltmesi (bkz. rapor EK):
  -- fee_plan_id cast'i kapılardan ÖNCEYDİ, bu yüzden üye OLMAYAN bir
  -- çağıran bozuk biçimli bir fee_plan_id gönderdiğinde `yetkisiz` yerine
  -- `gecersiz_girdi` alıyordu (bilgi sızdıran davranış + generate_invoices'ın
  -- "ayrıştırma kapılardan sonra" tasarımıyla tutarsızlık). Artık İKİ
  -- fonksiyon da BİREBİR aynı sırayı izliyor.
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

  -- ── Kapı 2: abonelik_yok (FOUND — A8/A9-1 dersi AYNEN) ──────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok (YENİ — starter planında fees:false) ────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_plan_id := nullif(p->>'fee_plan_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_plan_id is null;

  if not v_is_create and not exists (
    select 1 from fee_plans where id = v_plan_id and organization_id = v_org
  ) then
    raise exception 'plan_bulunamadi';
  end if;

  -- ── Alan doğrulaması ─────────────────────────────────────────────────
  v_name := trim(coalesce(p->>'name', ''));
  if v_name = '' or length(v_name) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_amount := (p->>'amount')::numeric(12,2);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_amount is null or v_amount <= 0 or v_amount > 1000000 then
    raise exception 'gecersiz_girdi';
  end if;

  v_period := p->>'period';
  if v_period is null or v_period not in ('monthly','term','yearly') then
    raise exception 'gecersiz_girdi';
  end if;

  v_academic_year := nullif(trim(coalesce(p->>'academic_year', '')), '');

  begin
    v_is_active := coalesce((p->>'is_active')::boolean, true);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- ── INSERT / UPDATE ──────────────────────────────────────────────────
  if v_is_create then
    insert into fee_plans (organization_id, name, amount, period, academic_year, is_active, location_id)
    values (v_org, v_name, v_amount, v_period, v_academic_year, v_is_active, v_location_id)
    returning id into v_plan_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'fee_plan.created', 'fee_plan', v_plan_id,
            jsonb_build_object('name', v_name, 'amount', v_amount, 'period', v_period));
  else
    update fee_plans set
      name = v_name,
      amount = v_amount,
      period = v_period,
      academic_year = v_academic_year,
      is_active = v_is_active,
      location_id = coalesce(v_location_id, location_id)
    where id = v_plan_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'fee_plan.updated', 'fee_plan', v_plan_id,
            jsonb_build_object('name', v_name, 'amount', v_amount, 'period', v_period));
  end if;

  return v_plan_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_lottery — kaynak: 20260808140000_merkez_rpc_kura.sql:629. DİKKAT:
--    INSERT bir `exception when unique_violation` bloğunun içinde (TOCTOU
--    sigortası, `lotteries_org_period_active_uq`) — o yapı BOZULMADI, yalnız
--    kolon eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_lottery(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_is_create boolean;

  v_title text;
  v_period text;
  v_quota int;
  v_reserve_count int;
  v_criteria jsonb;
  v_tiers jsonb;
  v_tier jsonb;
  v_tier_index int;
  v_key_elem jsonb;
  v_tier_key text;
  v_location_id uuid;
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
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_lottery_id := nullif(p->>'lottery_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_lottery_id is null;

  v_title := trim(coalesce(p->>'title', ''));
  if v_title = '' or length(v_title) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_period := p->>'period';
  if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_quota := (p->>'quota')::int;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_quota is null or v_quota < 1 or v_quota > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_reserve_count := (p->>'reserve_count')::int;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_reserve_count is null or v_reserve_count < 0 or v_reserve_count > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  v_criteria := coalesce(p->'criteria', '{}'::jsonb);
  if jsonb_typeof(v_criteria) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_criteria ? 'tiers' then
    v_tiers := v_criteria -> 'tiers';
    if jsonb_typeof(v_tiers) is distinct from 'array' or jsonb_array_length(v_tiers) > 5 then
      raise exception 'gecersiz_girdi';
    end if;

    for v_tier_index in 0 .. jsonb_array_length(v_tiers) - 1 loop
      v_tier := v_tiers -> v_tier_index;
      if jsonb_typeof(v_tier) is distinct from 'array' then
        raise exception 'gecersiz_girdi';
      end if;

      for v_key_elem in select * from jsonb_array_elements(v_tier) loop
        if jsonb_typeof(v_key_elem) is distinct from 'string' then
          raise exception 'gecersiz_girdi';
        end if;
        v_tier_key := v_key_elem #>> '{}';
        if v_tier_key is null or length(v_tier_key) = 0 or length(v_tier_key) > 40 then
          raise exception 'gecersiz_girdi';
        end if;
      end loop;
    end loop;
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- ── CREATE / UPDATE ──────────────────────────────────────────────────
  if v_is_create then
    -- İş kuralı (Final düzeltme turu — Aşama 12 dal-geneli inceleme F1,
    -- teknik-mimari.md §7.2b + §19 2026-08-03): aynı (org,period) için
    -- status draft/drawn/approved başka bir kura VARSA reddedilir — dönem
    -- başına TEK aktif/onaylı kura. Önceki "approved engellemez, tarihçe"
    -- kuralı KALDIRILDI: approved dönemde save_application zaten
    -- kura_kilitli fırlatıyor ve hiçbir yol başvuruyu pending'e
    -- döndürmüyor — bu yüzden ikinci bir draft HER ZAMAN havuz_bos'la
    -- ölü uca giderdi (canlı kanıtlandı). "İkinci tur/tarihçe" yeteneği
    -- v-sonrasına ERTELENDİ.
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('draft','drawn','approved')
    ) then
      raise exception 'donem_kurasi_var';
    end if;

    begin
      insert into lotteries (organization_id, period, title, quota, reserve_count, criteria, status, created_by, location_id)
      values (v_org, v_period, v_title, v_quota, v_reserve_count, v_criteria, 'draft', auth.uid(), v_location_id)
      returning id into v_lottery_id;
    exception when unique_violation then
      -- TOCTOU sigortası: yukarıdaki exists() ön-kontrolüyle INSERT arasında
      -- eşzamanlı ikinci bir create aynı (org,period) için araya girmiş olabilir
      -- (kısmi unique index #0 gerçek sigorta — generate_invoices deseni AYNEN).
      raise exception 'donem_kurasi_var';
    end;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'lottery.created', 'lottery', v_lottery_id,
            jsonb_build_object('title', v_title, 'period', v_period, 'quota', v_quota, 'reserve_count', v_reserve_count));
  else
    select * into v_lottery from lotteries
    where id = v_lottery_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'kura_bulunamadi';
    end if;

    if v_lottery.status <> 'draft' then
      raise exception 'kura_kilitli';
    end if;

    begin
      update lotteries set
        title = v_title,
        period = v_period,
        quota = v_quota,
        reserve_count = v_reserve_count,
        criteria = v_criteria,
        location_id = coalesce(v_location_id, location_id)
      where id = v_lottery_id;
    exception when unique_violation then
      -- Aynı sigorta UPDATE yolunda da geçerli: period değişikliği başka bir
      -- draft/drawn kurayla çakışırsa (aynı örtük kural, "create sırasında"
      -- ifadesinin ötesinde DB seviyesinde de korunur — Türkçe literal
      -- tutarlılığı için burada da yakalanır, ham unique_violation SIZMAZ).
      raise exception 'donem_kurasi_var';
    end;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'lottery.updated', 'lottery', v_lottery_id,
            jsonb_build_object('title', v_title, 'period', v_period, 'quota', v_quota, 'reserve_count', v_reserve_count));
  end if;

  return v_lottery_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. save_application — kaynak: 20260808140000_merkez_rpc_kura.sql:392
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_application(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_action text;
  v_application_id uuid;
  v_application applications%rowtype;
  v_is_create boolean;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;

  v_period text;
  v_first text;
  v_last text;
  v_birth_date_text text;
  v_birth_date date;
  v_gender text;
  v_guardian_name text;
  v_guardian_phone text;
  v_guardian_email text;
  v_priority_flags jsonb;
  v_note text;
  v_location_id uuid;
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
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  v_action := coalesce(nullif(trim(coalesce(p->>'action', '')), ''), 'save');
  if v_action not in ('save','withdraw') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_application_id := nullif(p->>'application_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_application_id is null;

  -- ══════════════════════════════════════════════════════════════════
  -- withdraw
  -- ══════════════════════════════════════════════════════════════════
  if v_action = 'withdraw' then
    if v_application_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;

    update applications set status = 'withdrawn' where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('action', 'withdraw'));

    return v_application_id;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- save (create / update) — action='save'
  -- ══════════════════════════════════════════════════════════════════
  if not v_is_create then
    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;
  end if;

  v_period := p->>'period';
  if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_is_create then
    -- CREATE'te de kura kilidi: dönemin lottery'si zaten drawn/approved ise
    -- yeni başvuru eklenemez (§7.2b AYNEN).
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;
  else
    -- period DEĞİŞTİRİLEMEZ — kura bağı (lottery_results.application_id →
    -- applications.period) sonradan tutarsız hale gelmesin.
    if v_period <> v_application.period then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  v_first := trim(coalesce(p->>'child_first_name', ''));
  v_last := trim(coalesce(p->>'child_last_name', ''));
  if v_first = '' or length(v_first) > 80 or v_last = '' or length(v_last) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  v_birth_date_text := p->>'birth_date';
  begin
    v_birth_date := v_birth_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_birth_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_birth_date > v_today or v_birth_date <= (v_today - interval '10 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  v_gender := nullif(trim(coalesce(p->>'gender', '')), '');
  if v_gender is not null and v_gender not in ('female','male','unspecified') then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_name := trim(coalesce(p->>'guardian_name', ''));
  if v_guardian_name = '' or length(v_guardian_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_phone := trim(coalesce(p->>'guardian_phone', ''));
  if length(v_guardian_phone) < 5 or length(v_guardian_phone) > 20 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_email := nullif(trim(coalesce(p->>'guardian_email', '')), '');
  if v_guardian_email is not null and v_guardian_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_priority_flags := coalesce(p->'priority_flags', '{}'::jsonb);
  if jsonb_typeof(v_priority_flags) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN;
  -- yalnız 'save' dalında anlamlı — 'withdraw' erken döndüğü için buraya
  -- ulaşmaz).
  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  if v_is_create then
    insert into applications (
      organization_id, period, child_first_name, child_last_name, birth_date, gender,
      guardian_name, guardian_phone, guardian_email, priority_flags, note, status, location_id
    ) values (
      v_org, v_period, v_first, v_last, v_birth_date, v_gender,
      v_guardian_name, v_guardian_phone, v_guardian_email, v_priority_flags, v_note, 'pending', v_location_id
    )
    returning id into v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.created', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last, 'period', v_period));
  else
    update applications set
      child_first_name = v_first,
      child_last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      guardian_name = v_guardian_name,
      guardian_phone = v_guardian_phone,
      guardian_email = v_guardian_email,
      priority_flags = v_priority_flags,
      note = v_note,
      location_id = coalesce(v_location_id, location_id)
    where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last));
  end if;

  return v_application_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. save_staff_member — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1233
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_staff_member(
  p_org uuid,
  p_staff uuid,
  p_profile jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_profile->>'name', ''));
  v_role_slug text := p_profile->>'role';
  v_phone text := trim(coalesce(p_profile->>'phone', ''));
  v_email text := trim(coalesce(p_profile->>'email', ''));
  v_default_shift text := p_profile->>'defaultShift';
  v_weekly_shifts jsonb := coalesce(p_profile->'weeklyShifts', '{}'::jsonb);
  v_user_id_text text := nullif(trim(coalesce(p_profile->>'userId', '')), '');
  v_user_id uuid;
  v_active_raw jsonb := p_profile->'active';
  v_active boolean;
  v_location_id_text text := nullif(trim(coalesce(p_profile->>'locationId', '')), '');
  v_location_id uuid;
  v_key text;
  v_val text;
  v_existing staff_members%rowtype;
  v_staff_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin personel kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — personelSchema sınırlarının SQL seviyesi aynası (TEK
  -- savunma hattı, TASARIM KARARI 1).
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_role_slug is null or v_role_slug not in ('ogretmen', 'yardimci', 'asci', 'temizlik', 'servis', 'idari') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_default_shift is null or v_default_shift not in ('sabah', 'ogle', 'tam-gun', 'kapali') then
    raise exception 'gecersiz_girdi';
  end if;
  -- active: jsonb_typeof ile GERÇEK boolean'a zorlanır (ham 22P02 sızdırmadan
  -- önce tip kontrolü — "yes"/"1" gibi zorlama-kabul eden metinler REDDEDİLİR).
  if v_active_raw is null or jsonb_typeof(v_active_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_active := (p_profile->>'active')::boolean;
  -- weekly_shifts: yalnız "1".."5" anahtarları + shift-enum değerleri (bilinmeyen
  -- anahtar/değer gecersiz_girdi — brief AYNEN).
  if jsonb_typeof(v_weekly_shifts) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_weekly_shifts) loop
    if v_key not in ('1', '2', '3', '4', '5') then
      raise exception 'gecersiz_girdi';
    end if;
    if v_val not in ('sabah', 'ogle', 'tam-gun', 'kapali') then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- Girdi kapısından SONRA: user_id korelasyon guard'ı (TASARIM KARARI 2) —
  -- ham uuid cast hatası sızdırmadan ÖNCE biçim regex'i.
  if v_user_id_text is not null then
    if v_user_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_user_id := v_user_id_text::uuid;
    -- FİX TURU 1 (G4 incelemesi bulgusu — Important): rol kısıtı EKLENDİ —
    -- yalnız status='active' kontrolü bir owner/admin'in bir PARENT'ın
    -- user_id'sini staff kaydına köprülemesine izin veriyordu; bugün sızıntı
    -- YOK (mevcut kapılar current_role'ü AYRICA doğruluyor) ama gelecekteki
    -- rol-duyarlı bir yüzey yalnız staff_members.user_id=auth.uid() köprüsüne
    -- güvenirse risk gerçekleşir — parent'a köprü artık kapalı.
    if not exists (
      select 1 from organization_members
      where organization_id = p_org and user_id = v_user_id and status = 'active'
        and role in ('teacher', 'admin', 'owner')
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_user_id := null;
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_location_id := null;
  end if;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  if p_staff is null then
    insert into staff_members (
      organization_id, name, role, phone, email, default_shift, weekly_shifts, user_id, active, location_id
    ) values (
      p_org, v_name, v_role_slug, nullif(v_phone, ''), nullif(v_email, ''), v_default_shift,
      v_weekly_shifts, v_user_id, v_active, v_location_id
    )
    returning id into v_staff_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi (brief AYNEN) —
    -- FOR UPDATE ile satır kilidi (child_contacts/absence_notices emsali AYNEN).
    select * into v_existing from staff_members
     where id = p_staff and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update staff_members
       set name = v_name,
           role = v_role_slug,
           phone = nullif(v_phone, ''),
           email = nullif(v_email, ''),
           default_shift = v_default_shift,
           weekly_shifts = v_weekly_shifts,
           user_id = v_user_id,
           active = v_active,
           location_id = coalesce(v_location_id, location_id)
     where id = p_staff and organization_id = p_org;

    v_staff_id := p_staff;
  end if;

  -- Audit (TASARIM KARARI 3): AD/TELEFON/E-POSTA YAZILMAZ — yalnız staff_id/
  -- role/active.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
          jsonb_build_object('staff_id', v_staff_id, 'role', v_role_slug, 'active', v_active));

  return v_staff_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. save_service_route — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1498
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_service_route(
  p_org uuid,
  p_route uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_data->>'name', ''));
  v_plate text := trim(coalesce(p_data->>'plate', ''));
  v_phone text := trim(coalesce(p_data->>'phone', ''));
  v_driver_id_text text := nullif(trim(coalesce(p_data->>'driverStaffId', '')), '');
  v_driver_id uuid;
  v_capacity_raw jsonb := p_data->'capacity';
  v_capacity integer;
  v_active_raw jsonb := p_data->'active';
  v_active boolean;
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_existing service_routes%rowtype;
  v_route_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin güzergah kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_staff_member'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — guzergahSchema sınırlarının SQL seviyesi aynası (TEK
  -- savunma hattı, personelSchema/save_staff_member kalıbı AYNEN).
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_plate <> '' and length(v_plate) > 20 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- capacity: jsonb_typeof ile GERÇEK number'a zorlanır (ham 22P02
  -- sızdırmadan önce tip kontrolü — save_staff_member'ın active alanı İLE AYNI
  -- kalıp); gönderilmemişse (null) opsiyonel alan atlanır.
  if v_capacity_raw is not null and jsonb_typeof(v_capacity_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_capacity_raw is not null then
    if (v_capacity_raw)::text !~ '^-?\d+$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_capacity := (v_capacity_raw)::text::integer;
    if v_capacity <= 0 then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_capacity := null;
  end if;
  -- active: jsonb_typeof ile GERÇEK boolean'a zorlanır (save_staff_member İLE
  -- AYNI kalıp).
  if v_active_raw is null or jsonb_typeof(v_active_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_active := (v_active_raw)::text::boolean;

  -- Şoför-rol guard'ı (TASARIM KARARI, brief AYNEN): driver_staff_id doluysa
  -- AYNI org + role='servis' + aktif olmalı — değilse gecersiz_girdi (ham
  -- FK-cast hatası sızdırmadan ÖNCE biçim regex'i, save_staff_member'ın
  -- user_id korelasyon guard'ı kalıbı AYNEN).
  if v_driver_id_text is not null then
    if v_driver_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_driver_id := v_driver_id_text::uuid;
    if not exists (
      select 1 from staff_members
      where id = v_driver_id and organization_id = p_org and role = 'servis' and active = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_driver_id := null;
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_location_id := null;
  end if;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  if p_route is null then
    insert into service_routes (
      organization_id, name, plate, driver_staff_id, phone, capacity, active, location_id
    ) values (
      p_org, v_name, nullif(v_plate, ''), v_driver_id, nullif(v_phone, ''), v_capacity, v_active, v_location_id
    )
    returning id into v_route_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi — FOR UPDATE ile
    -- satır kilidi (save_staff_member emsali AYNEN).
    select * into v_existing from service_routes
     where id = p_route and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update service_routes
       set name = v_name,
           plate = nullif(v_plate, ''),
           driver_staff_id = v_driver_id,
           phone = nullif(v_phone, ''),
           capacity = v_capacity,
           active = v_active,
           location_id = coalesce(v_location_id, location_id)
     where id = p_route and organization_id = p_org;

    v_route_id := p_route;
  end if;

  -- Audit (TASARIM KARARI 4): ad/plaka/telefon YAZILMAZ — yalnız route_id/
  -- active/driver_staff_id (yapısal alanlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.saved', 'service_route', v_route_id,
          jsonb_build_object('route_id', v_route_id, 'active', v_active, 'driver_staff_id', v_driver_id));

  return v_route_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 7. record_payment — kaynak: 20260808130000_merkez_rpc_uyelik.sql:732.
--    Yeni jsonb anahtarı YOK — damga faturadan (v_invoice.location_id)
--    TÜRETİLİR (Faz 2 devri): bu yeni bir kural değil, ortak damga kapısının
--    türetilmiş lokasyona uygulanmasıdır. RLS okumada zaten engelliyor
--    (payments'ın owner/admin dalı current_location_ids ile AND'li) ama bu
--    fonksiyon SECURITY DEFINER olduğu için RLS'i atlar — kapıyı KENDİSİ
--    taşımak zorunda. `v_invoice.location_id` şemaca NOT NULL (Faz 2
--    sertleştirmesi) — "is not null" kontrolüne gerek yok.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.record_payment(p jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_features jsonb;
  v_amount numeric(12,2);
  v_paid_at date;
  v_method text;
  v_note text;
  v_today date;
  v_existing_total numeric(12,2);
  v_new_status text;
begin
  -- Yalnız organization_id kapılardan ÖNCE ayrıştırılır (kapıların KENDİSİ
  -- buna ihtiyaç duyar) — 20260801100000_fee_rpc.sql kalıbı AYNEN.
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok (FOUND — A8/A9-1 dersi AYNEN) ──────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok (starter planında fees:false) ───────────────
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

  -- FOR UPDATE: satır kilidi — TOCTOU sigortası (Görev 2'nin generate_invoices'taki
  -- unique-index sigortasıyla AYNI sınıf yarış koşulu, ama burada eşzamanlı İKİ
  -- INSERT değil, aynı satırın "oku → hesapla → yaz" döngüsü riskli: kilit
  -- olmadan iki eşzamanlı çağrı aynı v_existing_total'ı (aşağıda) görüp ikisi de
  -- tutar_asimi kontrolünü geçebilir (canlı iki-bağlantı deneyiyle KANITLANDI:
  -- 40 TL'lik faturaya eşzamanlı 40+40=80 TL yazıldı, ikisi de existing_total=0
  -- gördü). `for update` ikinci bağlantıyı BİRİNCİ COMMIT edene dek bekletir;
  -- böylece v_existing_total her zaman GÜNCEL (commit edilmiş) toplamı görür.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'fatura_bulunamadi';
  end if;

  if v_invoice.status = 'cancelled' then
    raise exception 'iptal_edilemez';
  end if;

  -- NOT: 3+ ondalık girişler numeric(12,2) cast'iyle banker's-round ile 2 haneye
  -- yuvarlanır (ör. 99.999 → 100.00) — para 2 hane standarttır (Global Kısıt),
  -- UI zaten 2 hane gönderir; bu sessiz yuvarlama KASITLIDIR, ayrı bir kontrol
  -- EKLENMEZ.
  begin
    v_amount := (p->>'amount')::numeric(12,2);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_amount is null or v_amount <= 0 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_paid_at := (p->>'paid_at')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_paid_at is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_today := (now() at time zone 'Europe/Istanbul')::date;
  if v_paid_at > (v_today + 1) then
    raise exception 'gecersiz_girdi';
  end if;

  v_method := p->>'method';
  if v_method is null or v_method not in ('cash','transfer','card') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');

  -- ── tutar_asimi: fazla tahsilat YOK (MVP) ───────────────────────────
  select coalesce(sum(amount), 0) into v_existing_total
  from payments where invoice_id = v_invoice_id;

  if v_existing_total + v_amount > v_invoice.amount then
    raise exception 'tutar_asimi';
  end if;

  -- G20 Faz 3a — lokasyon damgası kapısı (Faz 2 devri, dosya başlığındaki
  -- yorumda AYNEN gerekçeli).
  if v_invoice.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by, note, location_id)
  values (v_org, v_invoice_id, v_amount, v_paid_at, v_method, auth.uid(), v_note, v_invoice.location_id);

  v_new_status := public.invoice_status_recompute(v_invoice_id);

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'payment.recorded', 'invoice', v_invoice_id,
          jsonb_build_object('amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'new_status', v_new_status));

  return v_new_status;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 8. log_communication — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1158.
--    İmza genişler (S3): sonda opsiyonel `p_location uuid default null`
--    eklenir. `create or replace` YETMEZ (parametre sayısı değişiyor, eski
--    6 parametreli çağrılar "function is not unique" ile düşerdi) — bu
--    yüzden DROP + CREATE (emsal: `20260808200000_muhasebe_cocuk_listesi_
--    class_id.sql:28-31`). Mevcut 6 argümanlı çağrılar (PostgREST adlandırılmış
--    parametrelerle çağırır) default sayesinde ÇALIŞMAYA DEVAM EDER.
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.log_communication(uuid, text, text, text, text, int);

create or replace function public.log_communication(
  p_org uuid,
  p_type text,
  p_action text,
  p_title text,
  p_target text,
  p_count int,
  p_location uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_title text := trim(coalesce(p_title, ''));
  v_target text := trim(coalesce(p_target, ''));
  v_log_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — tebligat/hatırlatma/resmi-yazı ÜRETEBİLEN roller
  -- (brief AYNEN "rol owner/admin/teacher"); parent DAHİL diğer hiçbir rol
  -- log YAZAMAZ.
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_expense/send_message'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — log_type/action sabit listeler (tablo CHECK'i YEDEK
  -- savunma hattı, save_expense kategori kalıbı AYNEN), title/target
  -- uzunluk-boşluk, count negatif OLAMAZ.
  if p_type is null or p_type not in ('tebligat', 'hatirlatma', 'resmi_yazi') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_action is null or p_action not in ('uretildi', 'kopyalandi', 'yazdirildi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = '' or length(v_target) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_count is null or p_count < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  -- `p_location` zaten uuid tipli parametre — metin ayrıştırma gerekmez.
  if p_location is not null
     and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by, location_id)
  values (p_org, p_type, p_action, v_title, v_target, p_count, auth.uid(), p_location)
  returning id into v_log_id;

  -- Audit: diff yalnız log_type+action (TASARIM KARARI 5'in devamı — title/
  -- target_summary/recipient_count audit_log'a YAZILMAZ, health_profile.
  -- updated/contact.requested İLE AYNI veri-minimizasyonu ilkesi; brief AYNEN
  -- "diff: log_type+action — minimal").
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'communication.logged', 'communication_log', v_log_id,
          jsonb_build_object('log_type', p_type, 'action', p_action));

  return v_log_id;
end;
$$;

revoke execute on function public.log_communication(uuid, text, text, text, text, int, uuid) from public;
grant execute on function public.log_communication(uuid, text, text, text, text, int, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 9. import_meb_event (S4) — kaynak: 20260808130000_merkez_rpc_uyelik.sql:1226.
--    İmza DEĞİŞMEDİ. MEB takvimi kurum geneli ORTAK (kullanıcı kararı):
--    hedef lokasyon çağıranın erişimine göre DEĞİL, org'un deterministik
--    ilk (Faz 2 backfill'iyle BİREBİR AYNI ifade) lokasyonuna göre seçilir —
--    bu yüzden diğer 8 yazma RPC'sinin `current_location_ids` ERİŞİM KAPISI
--    burada YOK (aşağıdaki yorumda gerekçesi yazılı, madde 6b'nin
--    `events_select` muafiyetiyle BİRLİKTE okunmalı). `on conflict
--    (organization_id, meb_key) where meb_key is not null do nothing` ve
--    `meb_key` kısmi unique indeksi DEĞİŞMEDİ (lokasyon başına satır
--    üretilmez).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.import_meb_event(p_org uuid, p_key text, p_title text, p_date date, p_type text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text := trim(p_title);
  v_key text := trim(p_key);
  v_event_id uuid;
  v_location_id uuid;
begin
  -- ÜÇ KAPI 1: Rol.
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'calendar.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik (create_staff_invitation'daki abonelik_yok bloğunun
  -- BİREBİR aynısı — yalnız VARLIK kontrolü, sayaç yok).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_key = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_type not in ('veli_toplantisi','kayit_yenileme','okul_etkinligi','resmi_tatil','diger') then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a (S4) — lokasyon damgası: MEB takvimi kurum geneli ORTAK
  -- içeriktir, bu yüzden diğer yazma RPC'lerinin `current_location_ids`
  -- ERİŞİM KAPISI burada BİLEREK YOK — hedef lokasyon çağıranın erişimine
  -- göre değil, org'un deterministik ilk (Faz 2 backfill'iyle BİREBİR AYNI
  -- ifade) lokasyonuna göre seçilir. `events_select` policy'si (madde 6b)
  -- zaten `meb_key is not null` satırları `current_location_ids`'ten MUAF
  -- tutuyor — yani hangi personel hangi lokasyona atanmış olursa olsun MEB
  -- etkinliğini GÖRÜR; damga burada yalnız KAYIT/rapor amaçlı, erişimi
  -- kısıtlamaz. `min(uuid)` KULLANILMADI (Faz 1 dersi) — `order by
  -- created_at, id limit 1` kalıbı.
  select l.id into v_location_id
  from locations l
  where l.organization_id = p_org and l.is_active
  order by l.created_at, l.id limit 1;

  -- İdempotent upsert: meb_key çakışmasında sessiz atlanır (partial unique
  -- index events_organization_id_meb_key_key ile aynı hedef/predicate).
  insert into events (organization_id, title, event_date, type, source, meb_key, created_by, location_id)
  values (p_org, v_title, p_date, p_type, 'meb', v_key, auth.uid(), v_location_id)
  on conflict (organization_id, meb_key) where meb_key is not null do nothing
  returning id into v_event_id;

  if v_event_id is null then
    -- Çakışma: zaten aktarılmış — MEVCUT satırın id'si döner (idempotent),
    -- audit YAZILMAZ (yalnız gerçek insert'te — brief Adım 2 (6)).
    select id into v_event_id from events
     where organization_id = p_org and meb_key = v_key;
    return v_event_id;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'event.meb_imported', 'event', v_event_id,
          jsonb_build_object('meb_key', v_key, 'title', v_title, 'event_date', p_date, 'type', p_type));

  return v_event_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6b. (S4) events_select muafiyeti — MEB kayıtları lokasyon koşulundan
--     muaf (kurum geneli ortak). Faz 2 gövdesi (`20260812110000_g20_
--     lokasyon_rls.sql:436-442`) AYNEN korunur, tek ekleme `or meb_key is
--     not null`. Muafiyet YALNIZ SELECT'e girer — yazma policy'lerinin
--     ÜÇÜNE de bu dosyada dokunulmadı, adları da HİÇ GEÇMİYOR.
-- ════════════════════════════════════════════════════════════════════

drop policy "events_select" on events;
create policy "events_select" on events
  for select using (
    organization_id in (select public.current_org_ids())
    and ( coalesce(public.current_role(organization_id), '') = 'parent'
          or meb_key is not null          -- S4: MEB takvimi kurum geneli ORTAK
          or location_id in (select public.current_location_ids(organization_id)) )
  );

-- ════════════════════════════════════════════════════════════════════
-- 10. import_teachers_to_staff (S3) — kaynak: 20260808150000_merkez_rpc_
--     operasyon.sql:1424. İmza DEĞİŞMEDİ. Damga öğretmenin KENDİ user_
--     locations atamasından türetilir; damga KAPISI (current_location_ids
--     kontrolü) BİLEREK UYGULANMAZ — döngü idempotent/toplu bir içe aktarım,
--     tek-tek yetki denetimi anlamsız (çağıran zaten staff.manage kapısından
--     geçti ve kendi org'unun öğretmenlerini içeri alıyor; öğretmenin KENDİ
--     ataması yapısal olarak zaten "erişilebilir" kümenin içinde — yetkisiz
--     fırlatacak bir senaryo yok).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.import_teachers_to_staff(p_org uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_member record;
  v_shift_source text;
  v_default_shift text;
  v_teacher_location uuid;
  v_staff_id uuid;
  v_count int := 0;
begin
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  for v_member in
    select om.user_id, p.full_name
      from organization_members om
      join profiles p on p.id = om.user_id
     where om.organization_id = p_org and om.role = 'teacher' and om.status = 'active'
  loop
    -- İDEMPOTENT: user_id-köprülü kayıt ZATEN varsa atla (brief AYNEN).
    if exists (
      select 1 from staff_members where organization_id = p_org and user_id = v_member.user_id
    ) then
      continue;
    end if;

    -- TASARIM KARARI 5: class_teachers → classes.shift, is_lead ÖNCE, soft-
    -- delete edilmiş sınıflar hariç, eşitlikte fiziksel/insert sırası (ctid).
    select c.shift into v_shift_source
      from class_teachers ct
      join classes c on c.id = ct.class_id
     where ct.organization_id = p_org and ct.user_id = v_member.user_id and c.deleted_at is null
     order by ct.is_lead desc, ct.ctid
     limit 1;

    v_default_shift := case
      when v_shift_source in ('sabah', 'ogle') then v_shift_source
      else 'tam-gun'
    end;

    -- G20 Faz 3a (S3) — lokasyon damgası öğretmenin KENDİ user_locations
    -- atamasından türetilir. `min(uuid)` KULLANILMADI (Faz 1 dersi) —
    -- `order by created_at, location_id limit 1`. Bulunamazsa null kalır;
    -- `set_location_id_default()` BEFORE INSERT trigger'ı devreye girer
    -- (tek lokasyonlu okulda org'un tek aktif lokasyonuna düşer, çok
    -- lokasyonluda NOT NULL fail-closed reddeder).
    select ul.location_id into v_teacher_location
    from user_locations ul
    where ul.organization_id = p_org and ul.user_id = v_member.user_id
    order by ul.created_at, ul.location_id
    limit 1;

    insert into staff_members (organization_id, name, role, default_shift, user_id, active, location_id)
    values (p_org, v_member.full_name, 'ogretmen', v_default_shift, v_member.user_id, true, v_teacher_location)
    returning id into v_staff_id;

    v_count := v_count + 1;

    -- Audit (TASARIM KARARI 3): save_staff_member İLE AYNI anahtar/diff biçimi.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
            jsonb_build_object('staff_id', v_staff_id, 'role', 'ogretmen', 'active', true));
  end loop;

  return v_count;
end;
$$;
