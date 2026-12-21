-- G30 Faz 5/B — dekont (payment_receipts) şeması + submit/resolve DEFINER
-- RPC'leri + payment-receipts storage kovası + K-B1 record_payment kapı
-- genişletmesi. Durum makinesi kopya kaynağı: resolve_absence_notice
-- (20260806110000_mazeret_sema.sql:243-373). Tablo/RLS/grant kalıbı:
-- child_documents (20260805210000:39) + incomes (20260825110000) İKİZİ.
--
-- TASARIM KARARI 1 (YENİ KOVA — `documents` YENİDEN KULLANILMAZ):
-- `documents` kovasının SELECT policy'si `lottery.manage` kapılıdır
-- (20260808120000:81-86 — kura tutanağı kovası). Dekontu oraya koymak ya kura
-- tutanaklarını muhasebeciye/veliye açar ya da dekontu yalnız kura yetkilisine
-- gösterir; ikisi de KABUL EDİLEMEZ.
--
-- ⚠⚠ TASARIM KARARI 2 (KOVAYA POLICY YAZILMAMASI BİLİNÇLİDİR — EKSİK DEĞİL):
-- `payment-receipts` kovası için `storage.objects` üzerinde authenticated/anon
-- policy'si HİÇ YAZILMAZ. RLS açık + policy yok = kimse erişemez. Yükleme
-- imzalı URL ile, okuma `sign-view` ile, ikisi de manage-payment-receipts
-- EF'inin service-role istemcisinden geçer (manage-child-documents duruşu
-- AYNEN). Yol-tahminiyle çapraz-kiracı okuma böylece YAPISAL olarak imkânsız.
-- SONRAKİ GÖREVLER: buraya "eksik kalmış" sanılan bir policy EKLEMEYİN.
--
-- TASARIM KARARI 3 (DURUM MAKİNESİ TEK YÖNLÜ): bekliyor → onaylandi |
-- reddedildi. Çözülmüş satır TEKRAR çözülemez (`gecersiz_durum`). Gerekçe:
-- onay bir `payments` satırı doğurur ve `payments`'ta `deleted_at` YOKTUR
-- (20260727224120:42-52) — geri alınabilir bir onay, geri alınamayan bir ödeme
-- bırakırdı. Veli reddedilen dekont yerine YENİ dekont yükler; eskisi denetim
-- izi olarak kalır.
--
-- TASARIM KARARI 4 (audit — veri minimizasyonu): receipt.submitted /
-- receipt.resolved. diff yalnız receipt_id + invoice_id + status (+ onayda
-- payment_id). Ret gerekçesi (serbest metin) ve dosya yolu diff'e GİRMEZ.
--
-- TASARIM KARARI 5 (K-B1 — record_payment kapısı `org.admin` → `fees.manage`):
-- G03'te muhasebe rolü `fees.manage`e eklenmiş ama `record_payment` `org.admin`
-- kapısında BIRAKILMIŞTI (20260808160000:5). Sonuç: `/fees` ekranı muhasebeciye
-- AÇIK (routes/fees/index.tsx:85 `can('fees.manage')`) ama "Ödeme Al" akışı
-- `yetkisiz` düşüyordu — G20'nin save_expense'te kapattığı asimetrinin İKİZİ.
-- Bu migration onu kapatır; dekont onayının ödeme yazabilmesi de buna bağlıdır.
-- GÖVDE BAŞKA HİÇBİR YERİNDE DEĞİŞMEZ — yalnız tek `role_can` argümanı.
--
-- G30 5/B EK TALİMAT (E2) — record_payment DÖNÜŞ TİPİ DEĞİŞTİ (text → jsonb):
-- resolve_payment_receipt'in onay dalı, oluşturulan `payments` satırının
-- id'sini `payment_receipts.payment_id`'ye YAZMAK zorunda (CHECK kısıtı bunu
-- dayatıyor) — record_payment `text` (yalnız invoice durumu) döndürdüğünden
-- bu imkânsızdı (DUR noktası — Opus kararı: Seçenek A, apps/web SIFIR
-- değişiklik: gerçek tüketici manage-fees EF'i, adaptör orada — bkz. EK
-- TALİMAT E4/manage-fees/index.ts:96 değişikliği). Postgres `create or
-- replace` DÖNÜŞ TİPİNİ DEĞİŞTİREMEZ — bu yüzden `drop` + `create` ZORUNLU.
-- Gövdenin GERİ KALANI (fatura kilidi, kısmi ödeme toplaması, invoice_status_
-- recompute, audit, beş kapı) 20260812120000:1135-1279 İLE BİREBİR AYNI —
-- yalnız İKİ nokta eklendi: `returning id into v_payment_id` + dönüş
-- `jsonb_build_object('status', v_new_status, 'payment_id', v_payment_id)`.
--
-- GERİ ALMA:
--   -- 1) record_payment'ı 20260812120000:1135 gövdesiyle (org.admin kapılı,
--   --    returns text) geri yükle ve ACL bloğunu TEKRAR bas:
--   --    drop function if exists public.record_payment(jsonb);
--   --    create function public.record_payment(p jsonb) returns text ... ;
--   --    (ACL: revoke public/anon/authenticated, grant authenticated+service_role)
--   -- 2) manage-fees/index.ts:96'yı `return json(200, { data });` olarak
--   --    geri al (E4 öncesi hâli — `data` doğrudan record_payment'ın text
--   --    dönüşüydü).
--   -- 3) supabase/tests/database/14_payments_overdue.sql'deki üç
--   --    `(public.record_payment(...))->>'status' as status` ifadesini
--   --    `public.record_payment(...) as status`e geri al.
--   drop function if exists public.resolve_payment_receipt(uuid, uuid, jsonb);
--   drop function if exists public.submit_payment_receipt(uuid, uuid, jsonb);
--   drop function if exists public.record_payment(jsonb);
--   drop table if exists public.payment_receipts;
--   delete from storage.buckets where id = 'payment-receipts';

-- ════════════════════════════════════════════════════════════════════
-- 1. Kova (K-B3: 4 tür, 10 MB). Policy YAZILMAZ — TASARIM KARARI 2.
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts', 'payment-receipts', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

-- ════════════════════════════════════════════════════════════════════
-- 2. payment_receipts — organization_id İLK kolon (CLAUDE.md §4).
-- ════════════════════════════════════════════════════════════════════

create table payment_receipts (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null,
  invoice_id uuid not null references invoices(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  submitted_by uuid not null references auth.users(id),
  file_path text not null,
  file_mime text not null,
  status text not null default 'bekliyor',
  declared_amount numeric(12,2),          -- K-B5: VELİ BEYANI — toplamlara GİRMEZ
  resolution_note text,
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  payment_id uuid references payments(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_receipts_org_id_unique unique (organization_id, id),
  -- İki-kolonlu FK: `on delete` YAZILMAZ (NO ACTION) — G21/G22 tuzağı.
  constraint payment_receipts_organization_id_location_id_fkey
    foreign key (organization_id, location_id) references locations (organization_id, id),
  constraint payment_receipts_status_check
    check (status in ('bekliyor', 'onaylandi', 'reddedildi')),
  constraint payment_receipts_mime_check
    check (file_mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  -- Durum bütünlüğü (K-B2: ret notu ZORUNLU).
  constraint payment_receipts_resolution_check check (
    (status = 'bekliyor'      and resolved_by is null and resolved_at is null
                              and payment_id is null and resolution_note is null)
    or (status = 'onaylandi'  and resolved_by is not null and resolved_at is not null)
    or (status = 'reddedildi' and resolved_by is not null and resolved_at is not null
                              and payment_id is null
                              and char_length(btrim(coalesce(resolution_note, ''))) > 0)
  ),
  -- ÇİFT SAYIM KAPISI (5/A dersi): bir payment en fazla BİR dekonttan doğar.
  constraint payment_receipts_payment_unique unique (payment_id),
  constraint payment_receipts_declared_amount_check
    check (declared_amount is null or (declared_amount > 0 and declared_amount <= 999999.99))
);

create index on payment_receipts (organization_id);
create index payment_receipts_kuyruk_idx on payment_receipts (organization_id, status)
  where deleted_at is null and status = 'bekliyor';
create index payment_receipts_invoice_idx on payment_receipts (invoice_id)
  where deleted_at is null;

create trigger set_updated_at before update on public.payment_receipts
  for each row execute function public.set_updated_at();
-- child_id dolu olduğundan set_location_id_default 1. daldan (çocuk türevli)
-- türetir (20260812100000:113-116).
create trigger set_location_default before insert on public.payment_receipts
  for each row execute function public.set_location_id_default();

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS — varsayılan kimse-erişemez.
-- ════════════════════════════════════════════════════════════════════

alter table payment_receipts enable row level security;

-- Veli: YALNIZ kendi çocuğu. `current_guardian_child_ids()` ev kalıbı
-- (invoices_guardian_select 20260805102000:39-40 BİREBİR) — elle join
-- YAZILMAZ (çapraz-org sızıntısına açık olurdu).
create policy "payment_receipts_parent_select" on payment_receipts
  for select using (
    deleted_at is null
    and child_id in (select public.current_guardian_child_ids())
  );

-- Muhasebe/yönetim: org geneli + kendi kampüsü.
create policy "payment_receipts_staff_select" on payment_receipts
  for select using (
    deleted_at is null
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'fees.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- ⚠ G25 Faz 2 ZORUNLULUĞU (20260817110000:26-31) — bekçi 66 bunu zorlar.
create policy mfa_aal2_kapisi on public.payment_receipts
  as restrictive
  to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Yazma policy'si YOK — tek yol aşağıdaki DEFINER RPC'ler.
revoke all on table public.payment_receipts from public, anon;
revoke all on table public.payment_receipts from authenticated;
grant select on table public.payment_receipts to authenticated;
grant all    on table public.payment_receipts to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. submit_payment_receipt — veli, YENİ dekont bildirir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.submit_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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
  -- ── Kapı 1: rol — YALNIZ veli. ───────────────────────────────────────
  if v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik. ────────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: özellik. ─────────────────────────────────────────────────
  if not public.effective_feature(p_org, 'fees') then
    raise exception 'ozellik_yok';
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
$$;

revoke execute on function public.submit_payment_receipt(uuid, uuid, jsonb) from public;
revoke execute on function public.submit_payment_receipt(uuid, uuid, jsonb) from anon;
revoke execute on function public.submit_payment_receipt(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.submit_payment_receipt(uuid, uuid, jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. resolve_payment_receipt — muhasebe/yönetim, onayla/reddet.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_payment_receipt(p_org uuid, p_receipt uuid, p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_receipt payment_receipts%rowtype;
  v_karar text;
  v_note text;
  v_amount numeric(12,2);
  v_paid_at date;
  v_method text;
  v_sonuc jsonb;
  v_new_status text;
  v_payment_id uuid;
begin
  -- ── Kapı 1: rol. ─────────────────────────────────────────────────────
  if not public.role_can(v_role, 'fees.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik. ────────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: özellik. ─────────────────────────────────────────────────
  if not public.effective_feature(p_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Kapı 4: girdi. ───────────────────────────────────────────────────
  v_karar := p_data->>'karar';
  if v_karar is null or v_karar not in ('onayla', 'reddet') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p_data->>'note', '')), '');
  if v_karar = 'reddet' and v_note is null then
    raise exception 'gecersiz_girdi';  -- K-B2: ret gerekçesi zorunlu.
  end if;

  if v_karar = 'onayla' then
    declare
      v_amount_raw jsonb := p_data->'amount';
    begin
      if v_amount_raw is null or jsonb_typeof(v_amount_raw) <> 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      v_amount := (p_data->>'amount')::numeric(12,2);
    end;
    if v_amount is null or v_amount <= 0 then
      raise exception 'gecersiz_girdi';
    end if;

    begin
      v_paid_at := (p_data->>'paidAt')::date;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_paid_at is null then
      raise exception 'gecersiz_girdi';
    end if;

    v_method := p_data->>'method';
    if v_method is null or v_method not in ('cash', 'transfer', 'card') then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ── Kapı 5: durum — FOR UPDATE (resolve_absence_notice/publish_
  --    development_report kalıbı AYNEN: kilit olmadan iki eşzamanlı resolve
  --    aynı 'bekliyor' satırı görüp ikisi de status kontrolünü geçebilir). ──
  select * into v_receipt from payment_receipts
  where id = p_receipt and organization_id = p_org and deleted_at is null
  for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_receipt.status <> 'bekliyor' then
    raise exception 'gecersiz_durum';
  end if;

  if v_karar = 'onayla' then
    -- G30 5/B EK TALİMAT E3 — record_payment artık jsonb {status, payment_id}
    -- döner (E2). İç-içe DEFINER çağrısı: auth.uid() korunur, record_payment'ın
    -- KENDİ beş kapısı (K-B1 sonrası fees.manage dahil) yeniden değerlendirilir.
    v_sonuc := public.record_payment(jsonb_build_object(
      'organization_id', p_org, 'invoice_id', v_receipt.invoice_id,
      'amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'note', v_note));
    v_new_status := v_sonuc->>'status';
    v_payment_id := (v_sonuc->>'payment_id')::uuid;

    -- Savunma dalı: normalde imkânsız (record_payment başarıyla dönerse
    -- payment_id her zaman dolu), ama sessiz null payment_receipts_
    -- resolution_check'i ihlal edip ham 23514 sızdırırdı.
    if v_payment_id is null then
      raise exception 'gecersiz_durum';
    end if;

    update payment_receipts
       set status = 'onaylandi', resolved_by = auth.uid(), resolved_at = now(),
           payment_id = v_payment_id, resolution_note = v_note
     where id = p_receipt and organization_id = p_org;
  else
    update payment_receipts
       set status = 'reddedildi', resolved_by = auth.uid(), resolved_at = now(),
           resolution_note = v_note
     where id = p_receipt and organization_id = p_org;
  end if;

  -- TASARIM KARARI 4: diff yalnız receipt_id + invoice_id + status (+ onayda
  -- payment_id). Ret gerekçesi (serbest metin) ve dosya yolu diff'e GİRMEZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'receipt.resolved', 'payment_receipt', p_receipt,
          case when v_karar = 'onayla'
            then jsonb_build_object('receipt_id', p_receipt, 'invoice_id', v_receipt.invoice_id,
                                     'status', 'onaylandi', 'payment_id', v_payment_id)
            else jsonb_build_object('receipt_id', p_receipt, 'invoice_id', v_receipt.invoice_id,
                                     'status', 'reddedildi')
          end);

  return v_payment_id;
end;
$$;

revoke execute on function public.resolve_payment_receipt(uuid, uuid, jsonb) from public;
revoke execute on function public.resolve_payment_receipt(uuid, uuid, jsonb) from anon;
revoke execute on function public.resolve_payment_receipt(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.resolve_payment_receipt(uuid, uuid, jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. K-B1 + E2 — record_payment: DROP + CREATE (dönüş tipi text → jsonb).
--    Gövde 20260812120000:1135-1279 İLE BİREBİR AYNI — yalnız üç nokta:
--    (a) :1166 kapısı 'org.admin' → 'fees.manage' (K-B1); (b) `returning id
--    into v_payment_id`; (c) dönüş jsonb_build_object(status, payment_id).
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.record_payment(jsonb);

create function public.record_payment(p jsonb)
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
  v_amount numeric(12,2);
  v_paid_at date;
  v_method text;
  v_note text;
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

  -- ── Kapı 1: yetkisiz (K-B1 — 'org.admin' → 'fees.manage': G03'te
  -- muhasebe rolü fees.manage'e eklenmişti ama record_payment org.admin
  -- kapısında bırakılmıştı; /fees ekranı muhasebeciye AÇIK ama "Ödeme Al"
  -- akışı yetkisiz düşüyordu — save_expense'teki asimetrinin İKİZİ). ──────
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
  values (v_org, v_invoice_id, v_amount, v_paid_at, v_method, auth.uid(), v_note, v_invoice.location_id)
  returning id into v_payment_id;

  v_new_status := public.invoice_status_recompute(v_invoice_id);

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'payment.recorded', 'invoice', v_invoice_id,
          jsonb_build_object('amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'new_status', v_new_status));

  return jsonb_build_object('status', v_new_status, 'payment_id', v_payment_id);
end;
$$;

-- ⚠ `drop`+`create` YENİ fonksiyon yaratır → hosted'da anon auto-grant'ı
-- basılır (G27 KRİTİK kök nedeni, 20260823100000:12-19) — tam üçlü ZORUNLU.
revoke execute on function public.record_payment(jsonb) from public;
revoke execute on function public.record_payment(jsonb) from anon;
revoke execute on function public.record_payment(jsonb) from authenticated;
grant  execute on function public.record_payment(jsonb) to authenticated, service_role;
