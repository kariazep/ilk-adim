-- 20261118120000_y4_belge_ekle.sql — Y4-4 (Belge ekle): yöneticinin aidata ödeme belgesi eklemesi, dekont onay
-- kuyruğunun veritabanı ucu kalkar
--
-- Amaç: yerel Windows geçişinde velinin yüklediği dekontu onaylama kuyruğu, yöneticinin aidata kendi eklediği ödeme
-- belgesine dönüşür (Y4, K-Y4-8). Velinin dekont yükleme yolu bu koşuda AYNEN kalır (veli portalı Y4-9 / Y4-10'da
-- kalkar):
--   (1) submit_payment_receipt — yönetici dalı (F1–F4): çağıranın rolü `parent` DEĞİLSE ve `fees.manage` iznine
--       sahipse (kurucu / yönetici / muhasebe) aidata belge ekler. Kapılar sırasıyla: invoiceId uuid değilse
--       `gecersiz_girdi`; fatura bu okulda ve silinmemiş değilse `gecersiz_girdi`; faturanın kampüsü
--       current_location_ids(p_org) içinde değilse `yetkisiz`; fatura `cancelled` ise `gecersiz_durum`; filePath /
--       fileMime kuralı veli dalıyla aynı; filePath `<p_org>/<invoiceId>/` ile başlamıyorsa `gecersiz_girdi`;
--       declaredAmount anahtarı dolu gelirse `gecersiz_girdi`. "Aynı faturada bekleyen dekont var" kapısı bu dalda
--       YOKTUR (bir aidata birden çok belge eklenebilir; ödenmiş aidat dahil). Satır `onaylandi` doğar:
--       resolved_by = auth.uid(), resolved_at = now(), payment_id ve resolution_note boş — belge eklemek tahsilat
--       OLUŞTURMAZ. Audit `receipt.submitted`, diff = {receipt_id, invoice_id, status: 'onaylandi', kayit: 'yonetici'}.
--       Veli dalı (`parent`) bugünkü gövdeyle AYNEN; öğretmen ve öbür roller `yetkisiz` (veli dalının ilk kapısı).
--   (2) resolve_payment_receipt DÜŞER (F7): onay / ret kuyruğu kalktı; işlevin tek çağıranı olan kuyruk ekranı aynı
--       koşuda istemciden sökülür. Veli portalından Y4-9'a dek gelen dekontlar `bekliyor` kalır.
-- Tablo, CHECK'ler, politikalar, kova ve get_pending_counts DEĞİŞMEZ (F8; `dekont` sayacı Y4-5'te düşer).
-- Kaynak: docs/superpowers/plans/y4-kartlar/y4-4-belge-ekle.md (P1; lider kararları F1–F4 / F7 / F8, "Paketler arası
-- arayüz").
--
-- YÖNTEM: submit_payment_receipt gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef) alındı; veli dalı
-- metni birebir korunur, yönetici dalı başına eklenir. İmza, dönüş tipi, SECURITY DEFINER, search_path, sahiplik ve
-- ACL değişmez (create or replace mevcut ACL'yi korur; grant / revoke YAZILMAZ). Yeni işlev, tablo, politika,
-- tetikleyici ya da indeks yoktur.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — iki işlevin bu migration'dan önceki katalog gövdesi (birebir) yorum işaretleri kaldırılıp
-- çalıştırılır; resolve_payment_receipt yeniden doğduğu için G40 kuralı gereği ACL'si de yeniden kurulur (önceki
-- katalog ACL'si: {postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}); submit_payment_receipt'in
-- ACL'si create or replace ile korunur.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- CREATE OR REPLACE FUNCTION public.submit_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb)
--  RETURNS uuid
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text := coalesce(public.current_role(p_org), '');
--   v_invoice invoices%rowtype;
--   v_invoice_id uuid;
--   v_file_path text;
--   v_file_mime text;
--   v_declared_amount_raw jsonb;
--   v_declared_amount numeric(12,2);
--   v_receipt_id uuid;
-- begin
--   -- ── Kapı 1: rol — YALNIZ veli. ───────────────────────────────────────
--   if v_role <> 'parent' then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- ── Kapı 4: girdi — invoiceId. ───────────────────────────────────────
--   -- (v_invoice_id ÜST düzey declare'de — nested blok İÇİNDE tanımlanıp
--   -- DIŞINDA kullanılan bir değişken "column does not exist" hatası verir,
--   -- bu dosyanın kendi ilk pgTAP koşumunda YAKALANDI ve düzeltildi.)
--   begin
--     v_invoice_id := (p_data->>'invoiceId')::uuid;
--   exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
--     raise exception 'gecersiz_girdi';
--   end;
--
--   if v_invoice_id is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   -- Fatura org-korelasyonlu + deleted_at is null + KENDİ çocuğunun faturası.
--   select * into v_invoice from invoices
--   where id = v_invoice_id and organization_id = p_org and deleted_at is null
--     and child_id in (select public.current_guardian_child_ids());
--   if not found then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   if v_invoice.status in ('paid', 'cancelled') then
--     raise exception 'gecersiz_durum';
--   end if;
--
--   v_file_path := nullif(trim(coalesce(p_data->>'filePath', '')), '');
--   v_file_mime := p_data->>'fileMime';
--   if v_file_path is null or v_file_mime is null
--     or v_file_mime not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
--   then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   -- declaredAmount OPSİYONEL (K-B5) — VARSA fail-closed simetrik kalıp
--   -- (save_expense/save_income'ın amount kapısıyla AYNI iki dallı desen,
--   -- TEK farkla: anahtar HİÇ YOKSA burada hata YOK, kapı atlanır).
--   v_declared_amount_raw := p_data->'declaredAmount';
--   if v_declared_amount_raw is not null and jsonb_typeof(v_declared_amount_raw) <> 'null' then
--     if jsonb_typeof(v_declared_amount_raw) <> 'number' then
--       raise exception 'gecersiz_girdi';
--     end if;
--     v_declared_amount := (p_data->>'declaredAmount')::numeric(12,2);
--     if v_declared_amount <= 0 or v_declared_amount > 999999.99 then
--       raise exception 'gecersiz_girdi';
--     end if;
--   end if;
--
--   -- ── Kapı 5: durum — aynı fatura için ZATEN bekleyen bir dekont var mı? ──
--   if exists (
--     select 1 from payment_receipts r
--     where r.invoice_id = v_invoice_id and r.status = 'bekliyor' and r.deleted_at is null
--   ) then
--     raise exception 'gecersiz_durum';
--   end if;
--
--   insert into payment_receipts (
--     organization_id, invoice_id, child_id, submitted_by, file_path, file_mime, declared_amount
--   ) values (
--     p_org, v_invoice_id, v_invoice.child_id, auth.uid(), v_file_path, v_file_mime, v_declared_amount
--   ) returning id into v_receipt_id;
--
--   -- TASARIM KARARI 4: diff yalnız receipt_id + invoice_id + status.
--   insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--   values (p_org, auth.uid(), 'receipt.submitted', 'payment_receipt', v_receipt_id,
--           jsonb_build_object('receipt_id', v_receipt_id, 'invoice_id', v_invoice_id, 'status', 'bekliyor'));
--
--   return v_receipt_id;
-- end;
-- $function$;
--
-- CREATE OR REPLACE FUNCTION public.resolve_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb)
--  RETURNS uuid
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text := coalesce(public.current_role(p_org), '');
--   v_receipt payment_receipts%rowtype;
--   v_karar text;
--   v_note text;
--   v_amount numeric(12,2);
--   v_paid_at date;
--   v_method text;
--   v_sonuc jsonb;
--   v_new_status text;
--   v_payment_id uuid;
-- begin
--   -- ── Kapı 1: rol. ─────────────────────────────────────────────────────
--   if not public.role_can(v_role, 'fees.manage') then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- ── Kapı 4: girdi. ───────────────────────────────────────────────────
--   v_karar := p_data->>'karar';
--   if v_karar is null or v_karar not in ('onayla', 'reddet') then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   v_note := nullif(trim(coalesce(p_data->>'note', '')), '');
--   if v_karar = 'reddet' and v_note is null then
--     raise exception 'gecersiz_girdi';  -- K-B2: ret gerekçesi zorunlu.
--   end if;
--
--   if v_karar = 'onayla' then
--     declare
--       v_amount_raw jsonb := p_data->'amount';
--     begin
--       if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
--         raise exception 'gecersiz_girdi';
--       end if;
--       v_amount := (p_data->>'amount')::numeric(12,2);
--     end;
--     if v_amount is null or v_amount <= 0 then
--       raise exception 'gecersiz_girdi';
--     end if;
--
--     begin
--       v_paid_at := (p_data->>'paidAt')::date;
--     exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
--       raise exception 'gecersiz_girdi';
--     end;
--     if v_paid_at is null then
--       raise exception 'gecersiz_girdi';
--     end if;
--
--     v_method := p_data->>'method';
--     if v_method is null or v_method not in ('cash', 'transfer', 'card') then
--       raise exception 'gecersiz_girdi';
--     end if;
--   end if;
--
--   -- ── Kapı 5: durum — FOR UPDATE (resolve_absence_notice/publish_
--   --    development_report kalıbı AYNEN: kilit olmadan iki eşzamanlı resolve
--   --    aynı 'bekliyor' satırı görüp ikisi de status kontrolünü geçebilir). ──
--   select * into v_receipt from payment_receipts
--   where id = p_receipt and organization_id = p_org and deleted_at is null
--   for update;
--   if not found then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   if v_receipt.status <> 'bekliyor' then
--     raise exception 'gecersiz_durum';
--   end if;
--
--   if v_karar = 'onayla' then
--     -- G30 5/B EK TALİMAT E3 — record_payment artık jsonb {status, payment_id}
--     -- döner (E2). İç-içe DEFINER çağrısı: auth.uid() korunur, record_payment'ın
--     -- KENDİ beş kapısı (K-B1 sonrası fees.manage dahil) yeniden değerlendirilir.
--     v_sonuc := public.record_payment(jsonb_build_object(
--       'organization_id', p_org, 'invoice_id', v_receipt.invoice_id,
--       'amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'note', v_note));
--     v_new_status := v_sonuc->>'status';
--     v_payment_id := (v_sonuc->>'payment_id')::uuid;
--
--     -- Savunma dalı: normalde imkânsız (record_payment başarıyla dönerse
--     -- payment_id her zaman dolu), ama sessiz null payment_receipts_
--     -- resolution_check'i ihlal edip ham 23514 sızdırırdı.
--     if v_payment_id is null then
--       raise exception 'gecersiz_durum';
--     end if;
--
--     update payment_receipts
--        set status = 'onaylandi', resolved_by = auth.uid(), resolved_at = now(),
--            payment_id = v_payment_id, resolution_note = v_note
--      where id = p_receipt and organization_id = p_org;
--   else
--     update payment_receipts
--        set status = 'reddedildi', resolved_by = auth.uid(), resolved_at = now(),
--            resolution_note = v_note
--      where id = p_receipt and organization_id = p_org;
--   end if;
--
--   -- TASARIM KARARI 4: diff yalnız receipt_id + invoice_id + status (+ onayda
--   -- payment_id). Ret gerekçesi (serbest metin) ve dosya yolu diff'e GİRMEZ.
--   insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--   values (p_org, auth.uid(), 'receipt.resolved', 'payment_receipt', p_receipt,
--           case when v_karar = 'onayla'
--             then jsonb_build_object('receipt_id', p_receipt, 'invoice_id', v_receipt.invoice_id,
--                                      'status', 'onaylandi', 'payment_id', v_payment_id)
--             else jsonb_build_object('receipt_id', p_receipt, 'invoice_id', v_receipt.invoice_id,
--                                      'status', 'reddedildi')
--           end);
--
--   return v_payment_id;
-- end;
-- $function$;
--
-- revoke all on function public.resolve_payment_receipt(uuid, uuid, jsonb) from public, anon, authenticated;
-- grant execute on function public.resolve_payment_receipt(uuid, uuid, jsonb) to authenticated, service_role;
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- (1) submit_payment_receipt — yönetici dalı (F1–F4)
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.submit_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_invoice invoices%rowtype;
  v_invoice_id uuid;
  v_file_path text;
  v_file_mime text;
  v_declared_amount_raw jsonb;
  v_declared_amount numeric(12,2);
  v_receipt_id uuid;
begin
  -- ── Y4-4 yönetici dalı (F1–F4): fees.manage sahibi (kurucu / yönetici /
  --    muhasebe) aidata ödeme belgesi ekler. Veli bu dala DÜŞEMEZ (rol önce
  --    `parent` diye elenir); fees.manage'i olmayan roller aşağıdaki veli
  --    dalının ilk kapısında `yetkisiz` alır. ──
  if v_role <> 'parent' and public.role_can(v_role, 'fees.manage') then
    begin
      v_invoice_id := (p_data->>'invoiceId')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_invoice_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- Fatura bu okulda + silinmemiş (velilik daraltması yok).
    select * into v_invoice from invoices
    where id = v_invoice_id and organization_id = p_org and deleted_at is null;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- Kampüs kapısı: `not exists` biçimi fail-closed (konum boş olsa da reddeder).
    if not exists (
      select 1 from public.current_location_ids(p_org) as l(location_id)
      where l.location_id = v_invoice.location_id
    ) then
      raise exception 'yetkisiz';
    end if;

    -- F3: iptal edilmiş aidata belge eklenmez; ödenmiş aidat dahil öbürlerine eklenir.
    if v_invoice.status = 'cancelled' then
      raise exception 'gecersiz_durum';
    end if;

    v_file_path := nullif(trim(coalesce(p_data->>'filePath', '')), '');
    v_file_mime := p_data->>'fileMime';
    if v_file_path is null or v_file_mime is null
      or v_file_mime not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
    then
      raise exception 'gecersiz_girdi';
    end if;

    -- Yol sahteciliği kapısı: nesne bu okulun bu faturasının klasöründe olmalı.
    if v_file_path not like (p_org::text || '/' || v_invoice_id::text || '/%') then
      raise exception 'gecersiz_girdi';
    end if;

    -- Yöneticinin belgesinde beyan edilen tutar yoktur.
    v_declared_amount_raw := p_data->'declaredAmount';
    if v_declared_amount_raw is not null and jsonb_typeof(v_declared_amount_raw) <> 'null' then
      raise exception 'gecersiz_girdi';
    end if;

    -- F2: tek adımda kayıtlı — onay adımı yok, tahsilat OLUŞTURULMAZ
    -- (payment_id ve resolution_note boş; resolution_check'in onaylandi dalı).
    insert into payment_receipts (
      organization_id, invoice_id, child_id, submitted_by, file_path, file_mime,
      status, resolved_by, resolved_at
    ) values (
      p_org, v_invoice_id, v_invoice.child_id, auth.uid(), v_file_path, v_file_mime,
      'onaylandi', auth.uid(), now()
    ) returning id into v_receipt_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, auth.uid(), 'receipt.submitted', 'payment_receipt', v_receipt_id,
            jsonb_build_object('receipt_id', v_receipt_id, 'invoice_id', v_invoice_id,
                               'status', 'onaylandi', 'kayit', 'yonetici'));

    return v_receipt_id;
  end if;

  -- ── Kapı 1: rol — YALNIZ veli. ───────────────────────────────────────
  if v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 4: girdi — invoiceId. ───────────────────────────────────────
  -- (v_invoice_id ÜST düzey declare'de — nested blok İÇİNDE tanımlanıp
  -- DIŞINDA kullanılan bir değişken "column does not exist" hatası verir,
  -- bu dosyanın kendi ilk pgTAP koşumunda YAKALANDI ve düzeltildi.)
  begin
    v_invoice_id := (p_data->>'invoiceId')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Fatura org-korelasyonlu + deleted_at is null + KENDİ çocuğunun faturası.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = p_org and deleted_at is null
    and child_id in (select public.current_guardian_child_ids());
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_invoice.status in ('paid', 'cancelled') then
    raise exception 'gecersiz_durum';
  end if;

  v_file_path := nullif(trim(coalesce(p_data->>'filePath', '')), '');
  v_file_mime := p_data->>'fileMime';
  if v_file_path is null or v_file_mime is null
    or v_file_mime not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- declaredAmount OPSİYONEL (K-B5) — VARSA fail-closed simetrik kalıp
  -- (save_expense/save_income'ın amount kapısıyla AYNI iki dallı desen,
  -- TEK farkla: anahtar HİÇ YOKSA burada hata YOK, kapı atlanır).
  v_declared_amount_raw := p_data->'declaredAmount';
  if v_declared_amount_raw is not null and jsonb_typeof(v_declared_amount_raw) <> 'null' then
    if jsonb_typeof(v_declared_amount_raw) <> 'number' then
      raise exception 'gecersiz_girdi';
    end if;
    v_declared_amount := (p_data->>'declaredAmount')::numeric(12,2);
    if v_declared_amount <= 0 or v_declared_amount > 999999.99 then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ── Kapı 5: durum — aynı fatura için ZATEN bekleyen bir dekont var mı? ──
  if exists (
    select 1 from payment_receipts r
    where r.invoice_id = v_invoice_id and r.status = 'bekliyor' and r.deleted_at is null
  ) then
    raise exception 'gecersiz_durum';
  end if;

  insert into payment_receipts (
    organization_id, invoice_id, child_id, submitted_by, file_path, file_mime, declared_amount
  ) values (
    p_org, v_invoice_id, v_invoice.child_id, auth.uid(), v_file_path, v_file_mime, v_declared_amount
  ) returning id into v_receipt_id;

  -- TASARIM KARARI 4: diff yalnız receipt_id + invoice_id + status.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'receipt.submitted', 'payment_receipt', v_receipt_id,
          jsonb_build_object('receipt_id', v_receipt_id, 'invoice_id', v_invoice_id, 'status', 'bekliyor'));

  return v_receipt_id;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- (2) resolve_payment_receipt — düşer (F7)
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
drop function public.resolve_payment_receipt(uuid, uuid, jsonb);
