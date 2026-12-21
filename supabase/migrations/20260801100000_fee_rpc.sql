-- Aidat yazma yolu: save_fee_plan + generate_invoices SECURITY DEFINER RPC'leri.
-- Kaynak: teknik-mimari.md §7.2a/§11.2 #24, Aşama 11 Görev 2 brief'i.
--
-- NEDEN SECURITY DEFINER (attendance/reports'un INVOKER kararından FARKLI):
-- fee_plans/invoices/payments tablolarında (20260727224120_fees.sql §3) client
-- YAZMA policy'si HİÇ YOK — "aidat yazmaları client'a kapalı" kararı bilinçli.
-- INVOKER fonksiyonlar RLS'e yaslanır (ör. save_attendance: "sınıf görünür mü?");
-- burada RLS zaten yazmayı tamamen kapattığından INVOKER hiçbir zaman çalışmaz.
-- Bu yüzden yetki kontrolü TAMAMEN fonksiyon içinde (üç kapı) yürütülür.
--
-- ÜÇ KAPI (her iki fonksiyonda AYNI SIRA): yetkisiz → abonelik_yok → ozellik_yok.
-- 1) yetkisiz: coalesce(current_role(org),'') not in ('owner','admin') — NULL
--    (üye değil/askıda) fail-closed (A7 kalıcı dersi).
-- 2) abonelik_yok: aktif/trialing abonelik satırı FOUND değilse (A8/A9-1 dersi:
--    coalesce DEĞİL, FOUND — satır hiç yoksa ile "features NULL" ayrıştırılır).
-- 3) ozellik_yok (bu aşamanın YENİ üçüncü kapısı): plans.features->>'fees'
--    coalesce'lı false değilse (starter planı fees:false).

-- ════════════════════════════════════════════════════════════════════
-- 1. save_fee_plan(p jsonb) returns uuid
--
-- Tutar değişikliği mevcut faturaları ETKİLEMEZ: invoices.amount üretimde
-- fee_plans.amount'tan KOPYALANIR (invoices.fee_plan_id "on delete set null" —
-- ilişki zaten kasıtlı olarak gevşek, §11.2 #24). Bu fonksiyon fee_plans
-- satırını günceller; invoices'a HİÇ dokunmaz.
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
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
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
  if coalesce((v_features->>'fees')::boolean, false) is not true then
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

  -- ── INSERT / UPDATE ──────────────────────────────────────────────────
  if v_is_create then
    insert into fee_plans (organization_id, name, amount, period, academic_year, is_active)
    values (v_org, v_name, v_amount, v_period, v_academic_year, v_is_active)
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
      is_active = v_is_active
    where id = v_plan_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'fee_plan.updated', 'fee_plan', v_plan_id,
            jsonb_build_object('name', v_name, 'amount', v_amount, 'period', v_period));
  end if;

  return v_plan_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. generate_invoices(p jsonb) returns jsonb
--
-- Idempotent toplu üretim: aynı (child_id, fee_plan_id, due_date) için
-- status != 'cancelled' VE deleted_at is null bir fatura VARSA o çocuk
-- ATLANIR — iptal edilmiş fatura ENGEL DEĞİL (yeniden üretime izin verir).
-- amount = plan.amount KOPYALANIR (bu andaki değer; sonraki plan değişikliği
-- bu satırı ETKİLEMEZ — save_fee_plan yorumuyla simetrik).
--
-- KISMİ UNIQUE INDEX (hakemlik düzeltmesi — bkz. rapor EK, "kontrolör hükmü:
-- ŞİMDİ kapat"): fonksiyon içindeki `exists(...)` ön-kontrolü TEK BAŞINA
-- eşzamanlılığa karşı YETERSİZ — iki eşzamanlı çağrı (çift tıklama/retry)
-- AYNI (child_id, fee_plan_id, due_date) için ikisi de exists()'i "yok"
-- görüp ikisi de INSERT edebilir (klasik TOCTOU yarışı), mükerrer fatura
-- üretir. Aşağıdaki kısmi unique index bunu VERİTABANI SEVİYESİNDE
-- imkansız kılar; predikatı exists() sorgusuyla BİREBİR aynı (status <>
-- 'cancelled' AND deleted_at is null) — cancelled/silinmiş faturalar
-- yeniden üretimi ENGELLEMEZ (mevcut "cancelled fatura → yeniden üretim"
-- kabul testiyle çelişmez, kısıtlı olarak İZİN VERİR).
-- ════════════════════════════════════════════════════════════════════

create unique index if not exists invoices_child_plan_due_active_uq
  on invoices (child_id, fee_plan_id, due_date)
  where status <> 'cancelled' and deleted_at is null;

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
  v_exists boolean;
  v_created int := 0;
  v_skipped int := 0;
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
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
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
  if coalesce((v_features->>'fees')::boolean, false) is not true then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA — plan_bulunamadi/gecersiz_girdi
  --    öncelik sırası: brief §Görev 2 "ÜÇ KAPI her ikisinde") ───────────
  begin
    v_plan_id := (p->>'fee_plan_id')::uuid;
    v_due_date := (p->>'due_date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_plan_id is null or v_due_date is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- "Bugün" İstanbul günü (A10 kalıbı, bkz. 20260731110000_dashboard_view.sql).
  -- due_date GEÇMİŞ OLABİLİR (dönem başı gecikmiş üretim meşru) ama
  -- bugün+2 yıldan İLERİ olamaz (fahiş ileri tarihli fatura üretimi reddi).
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

  -- ── Üretim (idempotent: status != 'cancelled' VE deleted_at is null
  --    fatura varsa ATLA) ───────────────────────────────────────────────
  foreach v_child_id in array v_child_ids loop
    v_exists := exists (
      select 1 from invoices
      where child_id = v_child_id and fee_plan_id = v_plan_id and due_date = v_due_date
        and status <> 'cancelled' and deleted_at is null
    );

    if v_exists then
      v_skipped := v_skipped + 1;
    else
      -- exists()-kontrolü TEK BAŞINA yarış koşuluna karşı yetersiz (bkz.
      -- yukarıdaki index NOT'u) — kısmi unique index gerçek sigorta; bu
      -- sarmalı blok index'in ürettiği ham 23505'in sızmasını engelleyip
      -- doğru sayaca (skipped) düşürür.
      begin
        insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status)
        values (v_org, v_child_id, v_plan_id, v_due_date, v_plan.amount, 'pending');
        v_created := v_created + 1;
      exception when unique_violation then
        v_skipped := v_skipped + 1;
      end;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.generated', 'fee_plan', v_plan_id,
          jsonb_build_object('fee_plan_id', v_plan_id, 'due_date', v_due_date,
                              'created', v_created, 'skipped', v_skipped));

  return jsonb_build_object('created', v_created, 'skipped', v_skipped);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. Yetkiler (§7 kuralı): yalnız authenticated + service_role EXECUTE alır.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_fee_plan(jsonb) from public;
revoke execute on function public.generate_invoices(jsonb) from public;

grant execute on function public.save_fee_plan(jsonb) to authenticated, service_role;
grant execute on function public.generate_invoices(jsonb) to authenticated, service_role;
