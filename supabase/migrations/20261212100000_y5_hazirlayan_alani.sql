-- 20261212100000_y5_hazirlayan_alani.sql — Y5-6: "Hazırlayan" alanı (ilacı veren, tahsil eden, okul müdürü)
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — bu migration'ın tersine sırayla: işlevler → haklar → kolonlar. Kesin önceki metin için
-- HEAD 9893663b üzerinde `db reset` sonrası pg_get_functiondef / information_schema.column_privileges esastır.
-- NOT: kolonlar geri eklenir ama İÇERİKLERİ geri gelmez (yerelde veri göçü yok, K-YW-2); düşürülen kolonlardaki
-- adlar (ilacı veren, tahsil eden, okul müdürü) kaybolur.
--
-- 1) İşlevler (önceki tanımı taşıyan migration):
--    get_receipt_data(jsonb)                   → 20261112100000_y2_abonelik_kapilari_sokumu.sql ("3/13 get_receipt_data")
--                                                 `create or replace`; ACL değişmez.
--    record_payment(jsonb)                     → 20260825130000_g30_dekont_sema.sql (son tam tanım) +
--                                                 20261112100000_y2_abonelik_kapilari_sokumu.sql (4b, literal silme);
--                                                 `create or replace`; ACL değişmez.
--    log_medication(uuid, uuid, text, text, text) düşer; log_medication(uuid, uuid, text, text) geri yaratılır →
--                                                 20261209100000_y5_ogretmen_muhasebe_erisimi.sql; ardından
--                                                 `revoke all on function public.log_medication(uuid, uuid, text, text)
--                                                 from public, anon, authenticated;` +
--                                                 `grant execute on function public.log_medication(uuid, uuid, text, text)
--                                                 to authenticated;` (ACL: postgres, authenticated, service_role).
--
-- 2) Haklar:
--    revoke update (principal_name) on public.organizations from authenticated;
--    revoke select (received_by_name) on public.payments from authenticated;
--
-- 3) Kolonlar (CHECK kısıtları kolonla birlikte düşer):
--    alter table public.organizations drop column principal_name;
--    alter table public.payments drop column received_by_name;
--    alter table public.medication_logs drop column given_by_name;
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
--
-- Amaç: yerel tek yöneticili uygulamada "kim yaptı" bilgisi hesabın profil adından okunmaz. Üç yere elle yazılan,
-- isteğe bağlı ad kolonu gelir; makbuz verisi hesabın adını hiçbir yolla döndürmez (K-Y5-3 (a)).
--   (1) F1 — medication_logs.given_by_name, payments.received_by_name, organizations.principal_name: text, boş
--       olabilir, varsayılansız; adlı CHECK (boş ya da kırpılmış hâli 1 … 120 karakter). given_by / received_by
--       kolonları, boş olamaz kısıtları ve yabancı anahtarları DEĞİŞMEZ (hesap izi durur). Dizin eklenmez.
--   (2) F2 — payments kolon maskelidir: yeni kolon için kolon düzeyinde SELECT; organizations için kolon düzeyinde
--       UPDATE (istemci Okul Bilgileri'nden doğrudan yazar, organizations_update politikası). Politika değişmez.
--   (3) F3 — log_medication beşinci parametreyi (p_given_by_name) alır: eski imza düşer, yenisi yaratılır; G40 üçlü
--       revoke + authenticated'a execute (sonuç ACL öncekiyle aynı küme).
--   (4) F4 — record_payment yükteki received_by_name anahtarını okur; kampüs kapısı boş değerde reddeden
--       `not exists` biçimine çevrildi (davranış aynı).
--   (5) F5 — get_receipt_data: alan_kisi profiles yerine payments.received_by_name kolonundan (boşken '').
-- YÖNTEM: üç işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef, taban HEAD 9893663b) alındı;
-- yalnız yukarıda sayılan satırlar ve öğretmen / muhasebe dönemini anlatan yorumlar (F6) değişti. İmza (log_medication
-- dışında), dönüş tipi, dil, oynaklık, SECURITY DEFINER, search_path ve sahiplik değişmez.
-- Kaynak: docs/superpowers/plans/y5-kartlar/y5-6-hazirlayan-alani.md (P1; lider kararları F1 … F6).

-- ════════════════════════════════════════════════════════════════════
-- 1. F1 — kolonlar
-- ════════════════════════════════════════════════════════════════════
alter table public.medication_logs add column given_by_name text
  constraint medication_logs_given_by_name_check
  check (given_by_name is null or length(trim(given_by_name)) between 1 and 120);

alter table public.payments add column received_by_name text
  constraint payments_received_by_name_check
  check (received_by_name is null or length(trim(received_by_name)) between 1 and 120);

alter table public.organizations add column principal_name text
  constraint organizations_principal_name_check
  check (principal_name is null or length(trim(principal_name)) between 1 and 120);

-- ════════════════════════════════════════════════════════════════════
-- 2. F2 — kolon hakları
-- ════════════════════════════════════════════════════════════════════
grant select (received_by_name) on public.payments to authenticated;
grant update (principal_name) on public.organizations to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. F3 — log_medication: beşinci parametre p_given_by_name
-- ════════════════════════════════════════════════════════════════════
drop function public.log_medication(uuid, uuid, text, text);

CREATE FUNCTION public.log_medication(p_org uuid, p_child uuid, p_medication text, p_note text DEFAULT NULL::text, p_given_by_name text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_medication text := nullif(trim(p_medication), '');
  v_note text := nullif(trim(p_note), '');
  v_given_by_name text := nullif(trim(p_given_by_name), '');
  v_log_id uuid;
begin
  -- KAPI 1: Rol — `health.manage` izni (owner / admin, okul geneli).
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: Girdi — @shared/medication ilacKaydiSchema sınırları SQL'de
  -- (medication zorunlu ≤200, note opsiyonel ≤500, given_by_name opsiyonel ≤120).
  -- Bu kapı org-korelasyon/rıza kapısından ÖNCE gelir (save_health_profile'daki
  -- AYNI sıra) — geçersiz girdi, çocuğun var olup olmadığından veya rıza
  -- durumundan BAĞIMSIZ olarak reddedilir.
  if v_medication is null or length(v_medication) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_given_by_name is not null and length(v_given_by_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — TASARIM KARARI 1, save_health_profile'dan
  -- BİREBİR kopya) ══════════════════════════════════════════════════════
  if not exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  ) then
    raise exception 'riza_yok';
  end if;

  insert into medication_logs (organization_id, child_id, medication, note, given_by, given_by_name, given_at)
  values (p_org, p_child, v_medication, v_note, auth.uid(), v_given_by_name, now())
  returning id into v_log_id;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız child_id.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'medication.given', 'medication_log', v_log_id,
          jsonb_build_object('child_id', p_child));

  return v_log_id;
end;
$function$;

revoke all on function public.log_medication(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.log_medication(uuid, uuid, text, text, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. F4 — record_payment: received_by_name + kampüs kapısı `not exists`
-- ════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.record_payment(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_amount numeric(12,2);
  v_paid_at date;
  v_method text;
  v_note text;
  v_received_by_name text;
  v_today date;
  v_existing_total numeric(12,2);
  v_new_status text;
  v_payment_id uuid;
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

  -- ── Kapı 1: yetkisiz (fees.manage izni) ─────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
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

  v_received_by_name := nullif(trim(coalesce(p->>'received_by_name', '')), '');
  if v_received_by_name is not null and length(v_received_by_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── tutar_asimi: fazla tahsilat YOK (MVP) ───────────────────────────
  select coalesce(sum(amount), 0) into v_existing_total
  from payments where invoice_id = v_invoice_id;

  if v_existing_total + v_amount > v_invoice.amount then
    raise exception 'tutar_asimi';
  end if;

  -- G20 Faz 3a — lokasyon damgası kapısı (Faz 2 devri, dosya başlığındaki
  -- yorumda AYNEN gerekçeli).
  if not exists (
    select 1 from public.current_location_ids(v_org) as kampus(id)
    where kampus.id = v_invoice.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by, received_by_name, note, location_id)
  values (v_org, v_invoice_id, v_amount, v_paid_at, v_method, auth.uid(), v_received_by_name, v_note, v_invoice.location_id)
  returning id into v_payment_id;

  v_new_status := public.invoice_status_recompute(v_invoice_id);

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'payment.recorded', 'invoice', v_invoice_id,
          jsonb_build_object('amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'new_status', v_new_status));

  return jsonb_build_object('status', v_new_status, 'payment_id', v_payment_id);
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 5. F5 — get_receipt_data: alan_kisi payments.received_by_name kolonundan
-- ════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.get_receipt_data(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_org uuid;
  v_payment_id uuid;
  v_payment payments%rowtype;
  v_invoice invoices%rowtype;
  v_plan_adi text;
  v_okul jsonb;
  v_cocuk jsonb;
  v_kalemler jsonb;
  v_alan_kisi text;
  v_odeme jsonb;
  v_kalan numeric(12,2);
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz (record_payment İLE AYNI kapı — makbuz görmek de
  -- tahsilat yetkisi ister) ────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_payment_id := (p->>'payment_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_payment_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Ödeme org-içi olmalı — org dışı/yok TEK hatayla kapatılır (bilgi
  -- sızdırmaz, record_payment'ın `fatura_bulunamadi` İLE AYNI ilke, yalnız
  -- burada tek bir gecersiz_girdi'ye indirgenmiştir çünkü çağıran zaten
  -- fees.manage sahibi — ayrım pratik değer taşımıyor).
  select * into v_payment from payments
  where id = v_payment_id and organization_id = v_org;

  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_invoice from invoices
  where id = v_payment.invoice_id and organization_id = v_org and deleted_at is null;

  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  select jsonb_build_object(
           'ad', o.name, 'adres', o.address, 'sehir', o.city,
           'telefon', o.phone, 'logo_yolu', o.logo_url)
    into v_okul
  from organizations o where o.id = v_org;

  select jsonb_build_object(
           'id', c.id, 'ad_soyad', c.first_name || ' ' || c.last_name, 'sinif', k.name)
    into v_cocuk
  from children c
  left join classes k on k.id = c.class_id and k.deleted_at is null
  where c.id = v_invoice.child_id;

  select fp.name into v_plan_adi from fee_plans fp where fp.id = v_invoice.fee_plan_id;

  select coalesce(jsonb_agg(
           jsonb_build_object('tur', ii.tur, 'ad', ii.ad, 'tutar', ii.tutar)
           order by ii.sira), '[]'::jsonb)
    into v_kalemler
  from invoice_items ii
  where ii.invoice_id = v_invoice.id and ii.organization_id = v_org;

  -- K2 İLE AYNI ilke — kalemsiz (eski) faturada örtük tek aidat kalemi
  -- (`@shared/fees`in `ortukKalemler`i İLE AYNI yedek ad: 'Aidat').
  if jsonb_array_length(v_kalemler) = 0 then
    v_kalemler := jsonb_build_array(jsonb_build_object(
      'tur', 'aidat', 'ad', coalesce(v_plan_adi, 'Aidat'), 'tutar', v_invoice.amount));
  end if;

  -- Tahsil edenin adı elle yazılan received_by_name kolonundan; hesabın profil adı dönmez (boşken '').
  v_alan_kisi := coalesce(v_payment.received_by_name, '');

  v_odeme := jsonb_build_object(
    'id', v_payment.id,
    'tutar', v_payment.amount,
    'tarih', v_payment.paid_at,
    'yontem', v_payment.method,
    'alan_kisi', coalesce(v_alan_kisi, ''),
    'not', v_payment.note);

  -- `payments` tablosunda iptal/soft-delete kolonu YOK (bugünkü şema) — TEK
  -- kaynak record_payment'ın `v_existing_total` hesabıyla AYNI: faturaya
  -- bağlı TÜM ödemelerin toplamı.
  select v_invoice.amount - coalesce(sum(p2.amount), 0) into v_kalan
  from payments p2
  where p2.invoice_id = v_invoice.id;

  return jsonb_build_object(
    'okul', v_okul,
    'cocuk', v_cocuk,
    'fatura', jsonb_build_object(
      'id', v_invoice.id,
      'plan_adi', v_plan_adi,
      'vade', v_invoice.due_date,
      'tutar', v_invoice.amount,
      'kalemler', v_kalemler),
    'odeme', v_odeme,
    'kalan', v_kalan);
end;
$function$;
