-- G26 Bölüm 6 Görev 1 — veri sahibi hakları zincirinin İLK görevi: ERİŞİM
-- KISITLAMA (D1). Veliye ekranda verilen söz: "Silme talebi, yasal olarak
-- saklanması zorunlu mali kayıtları (makbuzlar) kapsamaz"
-- (apps/web/src/features/parent-portal/messages.ts:142). G26 Bölüm 5'te
-- yazılan imha zinciri bu sözü TUTMUYORDU: invoices.child_id FK'si
-- `on delete cascade` (20260727224120_fees.sql:28), payments.invoice_id de
-- cascade (:46), ve purge_departed_children() tek bulk `delete from
-- children` yapıyordu (20260820110000_g26_saklama_imha.sql:185-188) →
-- saklanması zorunlu mali kayıt SİLİNİYORDU.
--
-- Bu migration "erişim kısıtlama" kavramını kurar: imha sırasında fatura/
-- tahsilat satırları SİLİNMEZ; çocukla bağı koparılır (child_id → null),
-- `restricted_at` damgası basılır ve RESTRICTIVE bir RLS katmanıyla bu
-- satırlar YALNIZ owner'a (org.privacy) görünür hâle gelir.
--
-- Kaynak: G26 Bölüm 6 Görev 1 görev kartı (Opus), docs/audit/08-kvkk-
-- envanteri.md bulgu #1. İskelet: 20260820110000_g26_saklama_imha.sql:1-100
-- (başlık/GERİ ALMA biçimi), :108-215 (purge_departed_children TABAN —
-- gövde BİREBİR korunur, yalnız 3 nokta değişir), 20260817110000_g25_mfa_
-- aal_politika.sql:86-92 (`with check` yazılmama gerekçesi + `to
-- authenticated` gerekçesi), 20260820100000_g26_saklama_sema.sql:86
-- (`coalesce(public.current_role(...), '')` sarmalaması), 20260819100000_
-- g26_riza_sema.sql:93-104 (RLS alt-sorgu sızıntı tuzağının deponun kaydı —
-- refere edilen tablonun RLS'i ÇAĞIRANIN yetkisiyle koşar).
--
-- ⚠ RLS ALT-SORGU TUZAĞI (payments_kisit_kapisi KENDİ restricted_at'ine
-- bakar, invoices'a ALT-SORGU YAZMAZ): RLS policy ifadelerindeki alt-
-- sorgular çağıran kullanıcının yetkisiyle koşar ve refere edilen tablonun
-- RLS'i de uygulanır; `payments` kapısı `not exists (select 1 from invoices
-- where … and invoices.restricted_at is not null)` yazsaydı, kısıtlı fatura
-- kullanıcıdan zaten RLS ile gizlendiği için `not exists(...)` sorgusu HİÇ
-- SATIR BULAMAZ ve TRUE döner — tahsilat SIZAR (aynı sınıf tuzağın deponun
-- kaydı: 20260819100000_g26_riza_sema.sql:93-104, orada infinite-recursion
-- biçiminde). Bu yüzden `payments`'ın KENDİ `restricted_at` kolonu vardır ve
-- kapı yalnız o kolona bakar.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * invoices/payments satırı SİLİNMEZ (bu migration'ın tüm fikri budur).
--   * medication_logs'a DOKUNULMAZ (🔒 hukukçu sorusu — kapsam dışı).
--   * retention_policies CHECK'ine kategori EKLENMEZ.
--   * get_finance_summary / v_dashboard_stats / aidat ekranına DOKUNULMAZ —
--     kısıtlı satırın DEFINER özetlerde kalması İSTENEN davranıştır (bu
--     satırlar hâlâ gerçek para hareketidir, yalnız client-RLS erişimi
--     kısıtlanır).
--   * purge_queue İŞLENMEZ (Edge Function ayrı görev).
--   * soft_delete_child / resolve_kvkk_request / create_kvkk_request
--     DEĞİŞTİRİLMEZ (Görev 2'nin kapsamı).
--   * cron.schedule TEKRAR ÇAĞRILMAZ — iş zaten kayıtlı
--     (20260820110000:240-243).
--   * Hukuki metin/süre YAZILMAZ.
--
-- GERİ ALMA (ters sırada):
--   drop policy if exists payments_kisit_kapisi on public.payments;
--   drop policy if exists invoices_kisit_kapisi on public.invoices;
--   -- mark_overdue_invoices: önceki tanım 20260801110000_payments_overdue.sql:317-339
--   -- purge_departed_children: önceki tanım 20260820110000_g26_saklama_imha.sql:108-215
--   alter table payments drop column restricted_at;
--   alter table invoices drop column restricted_at;
--   alter table invoices drop constraint invoices_child_id_fkey;
--   alter table invoices add constraint invoices_child_id_fkey
--     foreign key (child_id) references children(id) on delete cascade;
--   -- ⚠ child_id NOT NULL'a dönüş yalnız null satır KALMAMIŞSA mümkündür

-- ════════════════════════════════════════════════════════════════════
-- 1. Şema değişiklikleri — invoices.child_id nullable + FK cascade → set
--    null; iki restricted_at kolonu.
-- ════════════════════════════════════════════════════════════════════

-- Kısıt adı `invoices_child_id_fkey` Postgres'in varsayılan adlandırma
-- kuralından gelir (tablo_kolon_fkey, 20260727224120_fees.sql:28'de inline
-- `references` ile açıldı) — `drop constraint if exists` ile ad tahminine
-- KÖR GÜVENİLMEZ, yoksa sessizce atlanır.
alter table invoices alter column child_id drop not null;
alter table invoices drop constraint if exists invoices_child_id_fkey;
alter table invoices add constraint invoices_child_id_fkey
  foreign key (child_id) references children(id) on delete set null;

-- ⚠ DOKUNULMAYAN iki emsal (bilinçli, doğrulandı):
--   * invoices_child_plan_due_active_uq kısmi unique index'i
--     (20260801100000_fee_rpc.sql:176-178) — child_id NULL olan satırlar
--     Postgres'te birbirinden FARKLI sayılır (NULL <> NULL), çakışma doğmaz.
--   * set_location_default trigger'ı BEFORE INSERT'tir
--     (20260812100000_g20_lokasyon_kolonlar.sql:167-168) — UPDATE yolunu
--     (bu migration'ın restricted_at damgalaması) ETKİLEMEZ; location_id
--     NOT NULL kalır.

alter table invoices add column restricted_at timestamptz;
alter table payments add column restricted_at timestamptz;

comment on column invoices.restricted_at is
  'G26 Bölüm 6 (D1) — erişim kısıtlama damgası. NULL = normal satır; dolu =
   imha sırasında (purge_departed_children) çocukla bağı koparılmış
   (child_id null), yasal saklama nedeniyle SİLİNMEYEN mali kayıt. Yalnız
   org.privacy (owner) tarafından invoices_kisit_kapisi RESTRICTIVE
   politikasıyla görülebilir.';

comment on column payments.restricted_at is
  'G26 Bölüm 6 (D1) — erişim kısıtlama damgası, invoices.restricted_at ile
   AYNI anlamda. payments_kisit_kapisi RESTRICTIVE politikası bu KOLONA
   bakar, invoices''a alt-sorgu YAZMAZ: RLS alt-sorguları çağıranın
   yetkisiyle koşar ve kısıtlı fatura zaten gizli olduğundan bir "invoices''ta
   kısıtlı satır yok mu" alt-sorgusu yanlışlıkla true dönüp tahsilatı
   sızdırırdı (20260819100000_g26_riza_sema.sql:93-104 AYNI sınıf tuzak).';

-- payments'ta updated_at kolonu YOKTUR (20260727224120_fees.sql:57-59) —
-- trigger aranmaz/eklenmez.

-- ════════════════════════════════════════════════════════════════════
-- 2. purge_departed_children() — TABAN 20260820110000_g26_saklama_imha.
--    sql:108-215, gövde BİREBİR korunur. ÜÇ değişiklik:
--    (1) kuyruklama bloğundan SONRA / delete'ten ÖNCE küme-bazlı kısıtlama
--        damgası (invoices SONRA payments — fatura damgalı olmadan tahsilat
--        bulunamaz);
--    (2) delete from children DEĞİŞMEZ (FK artık set null olduğu için
--        fatura satırı ayakta kalır, child_id null olur);
--    (3) audit diff'ine kisitlanan_fatura/kisitlanan_odeme eklenir — org
--        kırılımı OLMADAN eklenirse çok-org'lu bir koşuda yanlış org'a
--        yazılır, bu yüzden damga sorgularının returning'i organization_id
--        de alır ve mevcut v_kuyruk_orgs kalıbıyla AYNI şekilde org başına
--        gruplanıp join edilir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.purge_departed_children()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bugun                  date := (now() at time zone 'Europe/Istanbul')::date;
  v_ids                    uuid[];
  v_kuyruk_orgs            uuid[];
  v_silinen_orgs           uuid[];
  v_kisitlanan_fatura_orgs uuid[];
  v_kisitlanan_odeme_orgs  uuid[];
  v_count                  integer;
begin
  -- Hedef küme (NİYET — henüz silinmedi): soft-delete edilmiş (deleted_at
  -- is not null) VE org'un 'ayrilan_cocuk' politikası VARSA VE retention_
  -- months NULL DEĞİLSE VE süre dolmuşsa. `status` kolonuna HİÇ bakılmaz —
  -- status='left' ama deleted_at is null olan çocuk (okulun bilinçli
  -- tuttuğu görünür arşiv kaydı, karar D2) bu join'e asla girmez.
  select array_agg(ch.id) into v_ids
    from children ch
    join retention_policies rp
      on rp.organization_id = ch.organization_id
     and rp.data_category = 'ayrilan_cocuk'
     and rp.retention_months is not null          -- ⚠ FAIL-SAFE: null = KAPALI
   where ch.deleted_at is not null
     and (ch.deleted_at at time zone 'Europe/Istanbul')::date
         + (rp.retention_months * interval '1 month') <= v_bugun;

  if v_ids is null then
    -- Boş hedef küme (hiç politika yok / hiçbir süre dolmamış / ikinci
    -- idempotent koşu — silinen satır bir daha seçilemez). Ayrı "işlendi"
    -- bayrağı GEREKMEZ.
    return 0;
  end if;

  -- Storage yollarını KUYRUKLA — `delete from children`'DAN ÖNCE (cascade
  -- satırları götürdükten sonra yollar okunamaz — sıra ZORUNLU). §3.2'deki
  -- 5 kaynak, tek insert…select…union all. `children.photo_url`/
  -- `daily_reports.photo_urls` adı "url" olsa da İÇERİĞİ PATH'tir — hiçbir
  -- ayrıştırma/normalizasyon yapılmadan OLDUĞU GİBİ yazılır. `returning
  -- organization_id` bu statement'ın KENDİ ürettiği satırların org
  -- dağılımını YAKALAR (DÜZELTME TURU 1 — watermark sezgisi yerine).
  with kuyruklanan as (
    insert into purge_queue (organization_id, bucket, object_path)
    select ch.organization_id, 'child-photos', ch.photo_url
      from children ch
     where ch.id = any(v_ids) and ch.photo_url is not null
    union all
    select dr.organization_id, 'report-photos', op.object_path
      from daily_reports dr
      cross join lateral unnest(dr.photo_urls) as op(object_path)
     where dr.child_id = any(v_ids) and op.object_path is not null
    union all
    select mi.organization_id, 'class-media', mi.storage_path
      from media_items mi
     where mi.target_child_id = any(v_ids)
    union all
    select cd.organization_id, 'documents', cd.file_path
      from child_documents cd
     where cd.child_id = any(v_ids) and cd.file_path is not null
    union all
    select aa.organization_id, 'documents', aa.belge_path
      from attendance_alerts aa
     where aa.child_id = any(v_ids) and aa.belge_path is not null
    returning organization_id
  )
  select array_agg(organization_id) into v_kuyruk_orgs from kuyruklanan;

  -- G26 Bölüm 6 (D1) — ERİŞİM KISITLAMA: `delete from children`'DAN ÖNCE
  -- fatura/tahsilat satırlarına damga basılır (SİLİNMEZ). Sıra ZORUNLU:
  -- payments damgası invoices damgasından SONRA (fatura damgalı olmadan
  -- tahsilat bulunamaz — aşağıdaki `exists` alt-sorgusu `i.restricted_at is
  -- not null`'a bakar). Fonksiyon DEFINER olduğu için RLS uygulanmaz,
  -- alt-sorgu güvenlidir (bu, RLS policy'sindeki alt-sorgu tuzağıyla AYNI
  -- sınıf değildir — burada çağıran `postgres`/DEFINER sahibi, RLS bypass
  -- eder). `restricted_at is null` şartı İDEMPOTENTLİK içindir (ikinci
  -- koşuda damga TAZELENMEZ). `NOT IN` YASAK — fail-closed `exists` kullanılır.
  with kisitlanan as (
    update invoices set restricted_at = now()
     where child_id = any(v_ids) and restricted_at is null
     returning organization_id
  )
  select array_agg(organization_id) into v_kisitlanan_fatura_orgs from kisitlanan;

  with kisitlanan_odeme as (
    update payments p set restricted_at = now()
     where restricted_at is null
       and exists (select 1 from invoices i
                    where i.id = p.invoice_id and i.restricted_at is not null)
     returning p.organization_id
  )
  select array_agg(organization_id) into v_kisitlanan_odeme_orgs from kisitlanan_odeme;

  -- Sil — TEK bulk delete (R1 deneyi: cascade tetikleyicisi class_
  -- memberships/attendance_alerts'i AYNI ifadede önce temizler, bileşik NO
  -- ACTION kontrolü ifade sonunda boş küme görür). `consents` FK'siz olduğu
  -- için dokunulmadan kalır; `kvkk_requests` cascade ile GİDER (bilinçli).
  -- `invoices.child_id` artık `on delete set null` olduğu için fatura
  -- satırı BU delete'te AYAKTA KALIR, yalnız child_id null olur (G26 Bölüm
  -- 6 D1 — bu migration'ın tüm fikri). `returning organization_id` GERÇEK
  -- silinen kümeyi yakalar — audit ve dönüş değeri BUNDAN türer, `v_ids`
  -- NİYET kümesinden DEĞİL (DÜZELTME TURU 1: eşzamanlı ikinci bir çağrı
  -- aynı v_ids'i seçip purge_queue'yu mükerrer doldurabilir, ama BU
  -- çağrının delete'i 0 satır bulursa audit da 0 yazar — "silindi" yalanı
  -- yapısal olarak imkansız hale gelir).
  with silinen as (
    delete from children where id = any(v_ids) returning organization_id
  )
  select array_agg(organization_id) into v_silinen_orgs from silinen;

  v_count := coalesce(array_length(v_silinen_orgs, 1), 0);

  -- Audit — org başına TEK satır, delete'ten SONRA, GERÇEK silinen kümeden
  -- (v_silinen_orgs) hesaplanır. `kuyruklanan_dosya`/`kisitlanan_fatura`/
  -- `kisitlanan_odeme` AYNI ilkeyle bu fonksiyon çağrısının kendi
  -- statement'larının `returning` çıktısından gelir — hepsi org başına
  -- ÖNCEDEN gruplanıp `s.org_id`'ye left join edilir (kartezyen çarpım
  -- riski yok). `diff` YALNIZ SAYI taşır — çocuk adı/soyadı/id listesi/veli
  -- bilgisi YAZILMAZ (imha kaydının kendisi yeni bir PII deposu olamaz).
  -- `actor_id = null` (cron, aktör yok), `entity_id = null` (tekil varlık
  -- yok) — ikisi de nullable (20260727223254_operations.sql:69-79).
  -- `action` katalogdan gelir (packages/shared/src/audit-actions.ts:52) —
  -- serbest metin YASAK. Eğer BU çağrının delete'i hiçbir satır bulmadıysa
  -- (v_count=0 — ör. eşzamanlı başka bir çağrı zaten silmiş) audit HİÇ
  -- YAZILMAZ.
  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    select s.org_id, null, 'data.deleted', 'children', null,
           jsonb_build_object(
             'silinen_cocuk', s.n,
             'kuyruklanan_dosya', coalesce(k.n, 0),
             'kisitlanan_fatura', coalesce(kf.n, 0),
             'kisitlanan_odeme', coalesce(ko.n, 0))
      from (select org_id, count(*) as n from unnest(v_silinen_orgs) as org_id group by org_id) s
      left join (select org_id, count(*) as n from unnest(v_kuyruk_orgs) as org_id group by org_id) k
        on k.org_id = s.org_id
      left join (select org_id, count(*) as n from unnest(v_kisitlanan_fatura_orgs) as org_id group by org_id) kf
        on kf.org_id = s.org_id
      left join (select org_id, count(*) as n from unnest(v_kisitlanan_odeme_orgs) as org_id group by org_id) ko
        on ko.org_id = s.org_id;
  end if;

  return v_count;
end;
$$;

-- ⚠ AYRI satırlar (`PUBLIC` ile `anon` ayrı grantee — biri revoke edilince
-- diğeri silinmez). `authenticated`'a ASLA verilmez — yalnız service_role/
-- pg_cron çağırır. (20260820110000:220-223 AYNEN — house-style yeniden yazım.)
revoke execute on function public.purge_departed_children() from public;
revoke execute on function public.purge_departed_children() from anon;
revoke execute on function public.purge_departed_children() from authenticated;
grant  execute on function public.purge_departed_children() to service_role;

-- pg_cron zamanlaması TEKRARLANMAZ — iş zaten kayıtlı
-- (20260820110000:240-243), bu migration `cron.schedule` ÇAĞIRMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 3. RESTRICTIVE erişim kapıları — `invoices`/`payments`e opted-in kısıt.
--    `to authenticated`: anon etkilenmez, service_role zaten RLS bypass
--    eder. `with check` YAZILMAZ (komut belirtilmediğinde `for all` +
--    `using` INSERT/UPDATE'e de uygulanır — istenen davranış budur; emsal
--    20260817110000_g25_mfa_aal_politika.sql:86-92). `coalesce(public.
--    current_role(...), '')` sarmalaması ZORUNLU (`role_can` null role ile
--    çağrılmaz — emsal 20260820100000_g26_saklama_sema.sql:86).
--    `mfa_aal2_kapisi` EKLENMEZ — yeni RLS'li TABLO açılmıyor, iki tablo
--    G25'te zaten kendi kapısını aldı.
-- ════════════════════════════════════════════════════════════════════

create policy invoices_kisit_kapisi on public.invoices
  as restrictive
  to authenticated
  using (
    restricted_at is null
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy')
  );

-- ⚠ KENDİ restricted_at kolonuna bakar — invoices'a ALT-SORGU YAZMAZ (bkz.
-- başlıktaki "RLS ALT-SORGU TUZAĞI" gerekçesi).
create policy payments_kisit_kapisi on public.payments
  as restrictive
  to authenticated
  using (
    restricted_at is null
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy')
  );

-- ════════════════════════════════════════════════════════════════════
-- 4. mark_overdue_invoices() — TABAN 20260801110000_payments_overdue.
--    sql:317-339, gövde BİREBİR korunur. TEK satır eklenir: kısıtlı
--    faturalar artık 'overdue'ya taşınmaz. Fonksiyon SECURITY DEFINER'dır
--    (sahibi postgres) → RLS'i ATLAR, bu yüzden RESTRICTIVE kapı bu cron'u
--    kendiliğinden DURDURMAZ — kısıt burada AÇIKÇA yazılmalıdır.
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
    and deleted_at is null
    and restricted_at is null;          -- ← G26 Bölüm 6 (D1)

  get diagnostics v_count = row_count;

  return v_count;
end;
$$;

-- İmza değişmez; grant bloğu house-style AÇIKÇA yeniden yazılır (mevcut
-- duruş AYNEN — 20260801110000_payments_overdue.sql:346-353). `authenticated`'a
-- ASLA verilmez — yalnız service_role/cron çağırır. `cron.schedule` TEKRARLANMAZ.
revoke execute on function public.mark_overdue_invoices() from public, anon, authenticated;
grant execute on function public.mark_overdue_invoices() to service_role;
