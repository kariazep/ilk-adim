-- G34 (F3, kullanıcı kararı K-G34-1, 2026-08-24) — generate_invoices +
-- cancel_invoice Kapı 1 genişler: org.admin → fees.manage. Muhasebe
-- (accounting) fatura dönemini kendisi AÇAR ve İPTAL EDER — K-B1
-- record_payment emsali (20260825130000_g30_dekont_sema.sql:475). Ekran
-- zaten fees.manage kapılı (apps/web/src/routes/fees/index.tsx:85
-- `can('fees.manage')`) — "görüp yapamama" tutarsızlığı kapanır. Kaynak
-- gövdeler (imza + diğer iki kapı + alan doğrulama + üretim/iptal mantığı +
-- audit) AYNEN kopyalandı, SON tanımları grep ile doğrulandı (bu iki
-- fonksiyonu sonradan başka hiçbir migration yeniden tanımlamıyor):
--   generate_invoices: 20260808130000_merkez_rpc_uyelik.sql:585-730
--   cancel_invoice:    20260812140000_g20_lokasyon_yetki.sql:970-1055
-- İmzalar DEĞİŞMEZ (ikisi de tek jsonb parametreli) — create or replace
-- yeterli, DROP YOK.
--
-- GERİ ALMA: her iki fonksiyonun Kapı 1 bloğunu kaynak satırlarından
-- (org.admin) geri kopyala:
--   generate_invoices (20260808130000_merkez_rpc_uyelik.sql:617-620):
--     if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
--       raise exception 'yetkisiz';
--     end if;
--   cancel_invoice (20260812140000_g20_lokasyon_yetki.sql:993-996):
--     if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
--       raise exception 'yetkisiz';
--     end if;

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

  -- Kapı 1: yetkisiz — G34 (F3, kullanıcı kararı K-G34-1): org.admin →
  -- fees.manage. record_payment K-B1 emsali (20260825130000:475): muhasebe
  -- fatura dönemini kendisi açar/iptal eder. Ekran zaten fees.manage kapılı
  -- (routes/fees/index.tsx:85) — "görüp yapamama" tutarsızlığı kapanır.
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

create or replace function public.cancel_invoice(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_features jsonb;
  v_has_payment boolean;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapı 1: yetkisiz — G34 (F3, kullanıcı kararı K-G34-1): org.admin →
  -- fees.manage. record_payment K-B1 emsali (20260825130000:475): muhasebe
  -- fatura dönemini kendisi açar/iptal eder. Ekran zaten fees.manage kapılı
  -- (routes/fees/index.tsx:85) — "görüp yapamama" tutarsızlığı kapanır.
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

  -- FOR UPDATE: AYNI TOCTOU sınıfı (bkz. record_payment'taki gerekçe) — kilit
  -- olmadan has_payment kontrolü ile aşağıdaki UPDATE arasında eşzamanlı bir
  -- record_payment çağrısı araya girip ödeme ekleyebilir; iptal o ödemeyi
  -- görmeden geçebilirdi. Kilit ikinci bağlantıyı BİRİNCİ COMMIT edene dek
  -- bekletir.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'fatura_bulunamadi';
  end if;

  v_has_payment := exists (select 1 from payments where invoice_id = v_invoice_id);

  if v_invoice.status <> 'pending' or v_has_payment then
    raise exception 'iptal_edilemez';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_invoice.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  update invoices set status = 'cancelled' where id = v_invoice_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.cancelled', 'invoice', v_invoice_id,
          jsonb_build_object('previous_status', v_invoice.status));
end;
$$;
