-- Aidat tahsilat yolu: record_payment + cancel_invoice + mark_overdue_invoices
-- SECURITY DEFINER RPC'leri + pg_cron zamanlaması.
-- Kaynak: teknik-mimari.md §7.2a/§11.2 #24, Aşama 11 Görev 3 brief'i.
--
-- ÜÇ KAPI (record_payment + cancel_invoice, 20260801100000_fee_rpc.sql'in
-- save_fee_plan/generate_invoices kalıbı BİREBİR — bkz. o dosyanın başlığındaki
-- gerekçe: aidat tablolarında client YAZMA policy'si YOK, bu yüzden yetki
-- kontrolü TAMAMEN fonksiyon içinde): yetkisiz → abonelik_yok → ozellik_yok.
-- Alan ayrıştırma (invoice_id ve sonrası) İKİ fonksiyonda da kapılardan SONRA.

-- ════════════════════════════════════════════════════════════════════
-- 0. invoice_status_recompute(v_invoice_id uuid) returns text
--
-- Tek yardımcı, DEFINER, yalnız iç kullanım + service_role (client'a HİÇ
-- grant edilmez — revoke all, sonra yalnız service_role'e grant). record_payment
-- içinden çağrılır; sahibi (fonksiyonu oluşturan rol) her zaman kendi
-- fonksiyonunu çağırabildiğinden bu revoke, record_payment'ın DEFINER
-- bağlamındaki iç çağrısını ETKİLEMEZ.
--
-- SIRA (brief'le birebir, DEĞİŞTİRİLEMEZ): toplam >= amount → 'paid';
-- değilse due_date < İstanbul-bugün → 'overdue'; değilse toplam > 0 →
-- 'partial'; değilse 'pending'. Yani geçmişe dönük vadeli bir fatura, kısmi
-- ödeme almış olsa bile ('overdue' kontrolü 'partial'dan ÖNCE) overdue kalır —
-- yalnız TAM ödeme (toplam >= amount) onu 'paid'e taşıyıp overdue'yu geçersiz
-- kılabilir (bkz. pgTAP: "overdue faturaya tam ödeme → recompute 'paid'").
-- ════════════════════════════════════════════════════════════════════

create or replace function public.invoice_status_recompute(v_invoice_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice invoices%rowtype;
  v_total numeric(12,2);
  v_today date;
  v_status text;
begin
  select * into v_invoice from invoices where id = v_invoice_id;
  if not found then
    raise exception 'fatura_bulunamadi';
  end if;

  select coalesce(sum(amount), 0) into v_total from payments where invoice_id = v_invoice_id;

  v_today := (now() at time zone 'Europe/Istanbul')::date;

  if v_total >= v_invoice.amount then
    v_status := 'paid';
  elsif v_invoice.due_date < v_today then
    v_status := 'overdue';
  elsif v_total > 0 then
    v_status := 'partial';
  else
    v_status := 'pending';
  end if;

  update invoices set status = v_status where id = v_invoice_id;

  return v_status;
end;
$$;

revoke execute on function public.invoice_status_recompute(uuid) from public;
grant execute on function public.invoice_status_recompute(uuid) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 1. record_payment(p jsonb) returns text
--
-- p = {organization_id, invoice_id, amount, paid_at:"YYYY-MM-DD",
--      method:"cash|transfer|card", note?:text|null}
-- Fazla tahsilat YOK (MVP): sum(mevcut ödemeler)+amount faturanın amount'unu
-- aşarsa tutar_asimi. Dönüş = invoice_status_recompute'un yeni status'ü.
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
  if coalesce((v_features->>'fees')::boolean, false) is not true then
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

-- ════════════════════════════════════════════════════════════════════
-- 2. cancel_invoice(p jsonb) returns void
--
-- Yalnız status='pending' VE hiç ödemesi yoksa iptal edilebilir (status=
-- 'cancelled'); aksi iptal_edilemez. "hiç ödemesi yoksa" kontrolü, normal
-- akışta status='pending' zaten ödeme yokluğuyla eşdeğerdir (herhangi bir
-- ödeme invoice_status_recompute'u tetikleyip status'ü pending'den uzaklaştırır)
-- ama savunmacı olarak İKİSİ de ayrı ayrı kontrol edilir.
-- ════════════════════════════════════════════════════════════════════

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
  if coalesce((v_features->>'fees')::boolean, false) is not true then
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

-- ════════════════════════════════════════════════════════════════════
-- 3. mark_overdue_invoices() returns integer — parametresiz cron işi.
--
-- Client'a TAMAMEN kapalı (revoke from public, anon, authenticated) — yalnız
-- service_role + postgres/cron çağırabilir. Org filtresi YOK (sistem geneli
-- toplu iş) — her org'un gecikmiş faturasını tek seferde işaretler.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mark_overdue_invoices()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date;
  v_count integer;
begin
  v_today := (now() at time zone 'Europe/Istanbul')::date;

  update invoices
  set status = 'overdue'
  where status in ('pending','partial')
    and due_date < v_today
    and deleted_at is null;

  get diagnostics v_count = row_count;

  return v_count;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. Yetkiler (§7 kuralı): record_payment/cancel_invoice → authenticated +
--    service_role. mark_overdue_invoices → YALNIZ service_role (client
--    ÇAĞIRAMAZ — cron/postgres zaten sahip olarak implicit çalıştırır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.record_payment(jsonb) from public;
revoke execute on function public.cancel_invoice(jsonb) from public;
revoke execute on function public.mark_overdue_invoices() from public, anon, authenticated;

grant execute on function public.record_payment(jsonb) to authenticated, service_role;
grant execute on function public.cancel_invoice(jsonb) to authenticated, service_role;
grant execute on function public.mark_overdue_invoices() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. pg_cron: mark_overdue_invoices() günlük UTC 00:30 (İstanbul 03:30)
--    çalışır. Idempotent zamanlama: önce jobname varsa unschedule (DO bloğu —
--    cron.unschedule bilinmeyen isimde hata verir, bu yüzden önce exists
--    kontrolü şart).
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'mark-overdue-invoices') then
    perform cron.unschedule('mark-overdue-invoices');
  end if;
end;
$$;

select cron.schedule('mark-overdue-invoices', '30 0 * * *', $$select public.mark_overdue_invoices()$$);
