-- Aşama 12 Görev 2 — özellik override yardımcısı + fees RPC'lerinin ozellik_yok
-- kapısını buna geçirilmesi. Kaynak: teknik-mimari.md §6.4, Aşama 12 Görev 2 brief'i.
--
-- NEDEN YENİ DOSYA (brief'ten SAPMA — kontrolör kararı): brief "effective_features
-- SQL yardımcısı Görev 1 dosyasına eklenir" diyordu; migration'lar APPEND-ONLY
-- (20260803100000_saglamlastirma.sql zaten Görev 1'de yazıldı ve dev/main'e
-- gitmemiş olsa bile geçmiş dosyaları değiştirmemek proje kuralı) — bu yüzden
-- ayrı, sıradaki dosya açıldı.
--
-- ════════════════════════════════════════════════════════════════════
-- 1. public.effective_feature(p_org uuid, p_key text) returns boolean
--
-- Tek kaynak: aktif/trialing abonelik satırının feature_overrides'ı VARSA
-- (anahtar mevcutsa) planı EZER, yoksa plan.features geçerli, o da yoksa
-- 'false' (fail-closed) — coalesce sırası packages/shared/src/features.ts'teki
-- effectiveFeatures'ın mantıksal ikizi (override → plan → false). Abonelik
-- satırı HİÇ yoksa (not found) da false — mevcut "abonelik_yok" kapılarının
-- FOUND mantığıyla (A8/A9-1 dersi) TUTARLI, ayrı bir dal GEREKMEZ: özellik
-- sorgusu abonelik yokluğunu zaten false'a düşürür.
--
-- SECURITY DEFINER + STABLE: yalnız okuma yapar (mutasyon yok), aynı
-- transaction içinde aynı sonucu döner. authenticated'a EXECUTE VERİLMEZ —
-- yalnız diğer SECURITY DEFINER RPC'ler (save_fee_plan/generate_invoices/
-- record_payment/cancel_invoice) içinden çağrılır; o RPC'ler zaten migration'ı
-- oluşturan rolün (postgres) sahipliğinde çalıştığından bu iç çağrı ayrı bir
-- grant'a ihtiyaç DUYMAZ (owner kendi fonksiyonunu her zaman çağırabilir).
-- Postgres'te fonksiyonlar varsayılan olarak PUBLIC'e EXECUTE alır — bu
-- yüzden açık `revoke` ŞART (aksi halde herhangi bir authenticated kullanıcı
-- bu yardımcıyı DOĞRUDAN çağırıp herhangi bir org için herhangi bir özellik
-- anahtarını sorgulayabilirdi — üç kapı guard'ını bypass eden bir bilgi
-- sızıntısı olurdu).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.effective_feature(p_org uuid, p_key text)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_result boolean;
begin
  select coalesce((s.feature_overrides->>p_key), (pl.features->>p_key), 'false')::boolean
  into v_result
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = p_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    return false;
  end if;

  return v_result;
end;
$$;

revoke execute on function public.effective_feature(uuid, text) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. Dört fees RPC'sinin YENİDEN tanımı (`create or replace`) — gövdeler
--    20260801100000_fee_rpc.sql / 20260801110000_payments_overdue.sql'den
--    AYNEN kopyalandı. TEK fark: her fonksiyonun "Kapı 3: ozellik_yok"
--    bloğu artık `plans.features->>'fees'`i DOĞRUDAN okumak yerine
--    `public.effective_feature(v_org, 'fees')` çağırır (org bazlı override'ı
--    hesaba katar). "Kapı 2: abonelik_yok" bloğu (select ... into v_features
--    ... if not found) OLDUĞU GİBİ kalır — üç kapı sırası (yetkisiz →
--    abonelik_yok → ozellik_yok) BOZULMAZ; v_features değişkeni artık Kapı 3'te
--    OKUNMUYOR ama Kapı 2'nin FOUND kontrolü için sorgu hâlâ gerekli, bu yüzden
--    silinmedi (plpgsql kullanılmayan değişken için hata VERMEZ).
--
--    Grant bloğu YOK (bilerek): `create or replace function`, argüman listesi
--    AYNI kaldığı sürece mevcut ACL'i (authenticated+service_role EXECUTE)
--    KORUR — Postgres'in bilinen davranışı; yeniden grant GEREKMİYOR.
-- ════════════════════════════════════════════════════════════════════

-- ── save_fee_plan (20260801100000_fee_rpc.sql §1 AYNEN, yalnız Kapı 3) ──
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

-- ── generate_invoices (20260801100000_fee_rpc.sql §2 AYNEN, yalnız Kapı 3) ──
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

-- ── record_payment (20260801110000_payments_overdue.sql §1 AYNEN, yalnız Kapı 3) ──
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

  insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by, note)
  values (v_org, v_invoice_id, v_amount, v_paid_at, v_method, auth.uid(), v_note);

  v_new_status := public.invoice_status_recompute(v_invoice_id);

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'payment.recorded', 'invoice', v_invoice_id,
          jsonb_build_object('amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'new_status', v_new_status));

  return v_new_status;
end;
$$;

-- ── cancel_invoice (20260801110000_payments_overdue.sql §2 AYNEN, yalnız Kapı 3) ──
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

  update invoices set status = 'cancelled' where id = v_invoice_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.cancelled', 'invoice', v_invoice_id,
          jsonb_build_object('previous_status', v_invoice.status));
end;
$$;
