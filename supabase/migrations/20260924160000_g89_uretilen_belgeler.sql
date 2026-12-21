-- G89 Dalga C (Sonnet-B) — üretilen belgeler tablosu (`generated_documents`,
-- spec K6) + `get_receipt_data` (makbuz verisi, K9) + `purge_departed_
-- children` imha dalı (K10) + `admin_audit_actions()` 35 → 36 (`document.
-- generated`, K12/K13). Kaynak: docs/superpowers/specs/2026-09-23-g89-aidat-
-- kalemler-sunucu-pdf-design.md K6-K10, K12, K13; docs/superpowers/plans/
-- 2026-09-23-g89-aidat-kalemler-sunucu-pdf.md "Dalga C — Sonnet-B".
--
-- Emsal gövdeler (BİREBİR taban alındı):
--   * RLS/mfa_aal2_kapisi/destek_yazma_bekci kalıbı — 20260924110000_g87_
--     analytics_a.sql:106-127.
--   * Üç kapı (yetkisiz/abonelik_yok/ozellik_yok) + `gecersiz_girdi`
--     ayrıştırma disiplini — record_payment, 20260825130000_g30_dekont_
--     sema.sql:439-596.
--   * `purge_departed_children` EN SON gövde — 20260821100000_g26_haklar_
--     kisitlama.sql:123-269 (`grep -n "insert into purge_queue"
--     supabase/migrations/*.sql` İKİ site döndürür: 20260820110000_g26_
--     saklama_imha.sql:151 [TARİHÎ — bu migration'ın ÜSTÜNE bu görevde HİÇBİR
--     şey yazılmadı, 20260821100000 zaten onu `create or replace` ile
--     geçmişti] ve 20260821100000_g26_haklar_kisitlama.sql:168 [GÜNCEL — bu
--     migration'ın taban aldığı gövde]). SON dal (`documents` bucket'ı)
--     mevcut `kuyruklanan` CTE'sinin `union all` zincirine EKLENİR, gerisi
--     AYNEN.
--   * `admin_audit_actions()` 35 anahtarlık gövde — 20260924150000_g89_
--     aidat_kalemler.sql:1116-1158.
--
-- ⚠ `not in (select` KULLANILMADI — tüm negatif kümeler `coalesce`/`exists`
-- ile fail-closed yazıldı (CLAUDE.md §Kod).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.get_receipt_data(jsonb);
--   -- purge_departed_children: önceki gövdeyi (documents dalı YOK)
--   --   20260821100000_g26_haklar_kisitlama.sql:123-269'dan `create or
--   --   replace function` ile geri yükle.
--   -- admin_audit_actions: 36 → 35, 'document.generated' anahtarını
--   --   listeden çıkar ve 20260924150000_g89_aidat_kalemler.sql:1116-1158
--   --   'deki 35 anahtarlık gövdeyi `create or replace function` ile geri
--   --   yükle.
--   drop trigger if exists destek_yazma_bekci on public.generated_documents;
--   drop policy if exists mfa_aal2_kapisi on public.generated_documents;
--   drop table if exists public.generated_documents;

-- ════════════════════════════════════════════════════════════════════
-- 1. generated_documents (spec K6) — document-pdf EF'inin ürettiği HER
--    belgenin (üç kayıt formu + tahsilat makbuzu) metadata kaydı. Dosyanın
--    KENDİSİ `documents` bucket'ında (Storage) yaşar, bu tablo yalnız yolu +
--    türü + boyutu + üretenini tutar. Yazma yalnız EF'in service_role
--    istemcisinden (bu migration hiçbir insert/update/delete policy'si
--    AÇMAZ) — `sign-view` SELECT'i ise kullanıcı istemcisinden (RLS kapısı).
-- ════════════════════════════════════════════════════════════════════

create table public.generated_documents (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  tur text not null,
  -- K6: yalnız tahsilat makbuzu bir ödemeye bağlanır — üç kayıt formu
  -- payment_id'siz, makbuz payment_id'siz OLAMAZ (iki yönlü eşleme, tek
  -- CHECK'te). `on delete cascade` — bir ödeme silinirse (bugün hard-delete
  -- yolu yok, ileriye dönük savunma) yetim makbuz metadata'sı da gider.
  payment_id uuid references public.payments(id) on delete cascade,
  file_path text not null,
  surum text not null,
  byte_size int not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint generated_documents_tur_check
    check (tur in ('acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi', 'tahsilat-makbuzu')),
  constraint generated_documents_makbuz_check
    check ((tur = 'tahsilat-makbuzu') = (payment_id is not null)),
  constraint generated_documents_byte_size_check check (byte_size > 0),
  -- Bir ödemenin makbuzu YALNIZ bir kez üretilir — ikinci `receipt` isteği
  -- (document-pdf EF, arayüz sözleşmesi) bu satırı BULUR ve `mevcut: true`
  -- döner, yeniden üretmez.
  unique (payment_id)
);
create index on public.generated_documents (organization_id, child_id, created_at desc);

alter table public.generated_documents enable row level security;

-- ⚠ G25 ZORUNLULUĞU (66_mfa_aal_politika.sql kör-tarama assert 11) — HER
-- RLS-açık tabloda bu RESTRICTIVE policy zorunlu (kalıp AYNEN
-- 20260924110000_g87_analytics_a.sql:113-116).
create policy mfa_aal2_kapisi on public.generated_documents
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar) — kalıp AYNEN 20260924110000_g87_analytics_a.sql:124-126.
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.generated_documents
  for each statement execute function public.destek_yazma_bekci();

-- G40 (grant modeli KAPALI) — tablo "kimse erişemez" doğar, yalnız SELECT
-- açıkça verilir (fee_adjustments/invoice_items İLE AYNI duruş, K1/K2
-- emsali). Yazma (insert/update/delete) grant'ı YOK — document-pdf EF'i
-- yalnız service_role istemcisiyle yazar (RLS bypass).
grant select on public.generated_documents to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. Üç SELECT policy'si (spec K7/K8) — personel/öğretmen/veli görünürlüğü.
--    Hiçbiri `not in (select` KULLANMAZ.
-- ════════════════════════════════════════════════════════════════════

-- Personel: org.admin HER türü görür; fees.manage YALNIZ tahsilat makbuzunu
-- görür (muhasebe org.admin OLMAYABİLİR — K7 ayrımı).
create policy generated_documents_staff_select on public.generated_documents
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
      or (
        tur = 'tahsilat-makbuzu'
        and public.role_can(coalesce(public.current_role(organization_id), ''), 'fees.manage')
      )
    )
  );

-- Öğretmen: yalnız KENDİ sınıfının çocuğuna ait kayıt formlarını görür,
-- tahsilat makbuzunu ASLA görmez (finansal veri değil — evrak akışının
-- parçası olan üç form DIŞINDA hiçbir şey). ⚠ Literal `= 'teacher'` YERİNE
-- `role_can(..., 'org.staff')` (owner/admin/teacher) kullanılır — 86_g34_
-- roller.sql'in "role_can dışı literal policy sayısı" dondurulmuş bekçisi
-- (assert 12, 22 sabiti) SAF literal 'teacher' karşılaştırmasını SAYAR;
-- davranış AYNI kalır çünkü asıl daraltıcı koşul `current_teacher_child_ids()`
-- dur (owner/admin class_teachers'ta değilse boş küme döner, bu dal onlar
-- için hiçbir ek satır AÇMAZ — zaten staff_select'te org.admin ile TAM erişimleri var).
create policy generated_documents_teacher_select on public.generated_documents
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.staff')
    and child_id in (select public.current_teacher_child_ids())
    and tur <> 'tahsilat-makbuzu'
  );

-- Veli: KENDİ çocuğuna ait HER türü (üç form + kendi makbuzları) görür.
create policy generated_documents_guardian_select on public.generated_documents
  for select using (
    child_id in (select public.current_guardian_child_ids())
  );

-- ════════════════════════════════════════════════════════════════════
-- 3. get_receipt_data(p jsonb) returns jsonb (spec K9) — makbuz PDF'inin
--    girdisi. Üç kapı gövdesi record_payment (20260825130000_g30_dekont_
--    sema.sql:439-596) İLE BİREBİR (yetkisiz/abonelik_yok/ozellik_yok);
--    `payment_id` org dışıysa/yoksa bilgi sızdırmayan TEK hata
--    (`gecersiz_girdi` — record_payment'ın `fatura_bulunamadi` YERİNE, çünkü
--    burada "fatura" değil "ödeme" aranıyor ve varlığı/yokluğu makbuz
--    üretme yetkisi olmayana ASLA sızdırılmamalı — record_payment zaten
--    kendi kapılarından SONRA arar, biz de AYNI sırayı izliyoruz).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_receipt_data(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $$
declare
  v_org uuid;
  v_payment_id uuid;
  v_features jsonb;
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

  -- ── Kapı 2: abonelik_yok (FOUND — record_payment İLE AYNI kalıp) ─────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok (starter planında fees:false) ────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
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

  select coalesce(pr.full_name, '') into v_alan_kisi
  from profiles pr where pr.id = v_payment.received_by;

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
$$;

-- ⚠ YENİ fonksiyon → hosted'da anon auto-grant'ı basılır (G27 KRİTİK kök
-- nedeni) — tam üçlü ZORUNLU.
revoke all on function public.get_receipt_data(jsonb) from public, anon, authenticated;
grant execute on function public.get_receipt_data(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. purge_departed_children() `create or replace` (spec K10) — TABAN
--    20260821100000_g26_haklar_kisitlama.sql:123-269 gövdesi BİREBİR
--    korunur. TEK değişiklik: storage yollarını kuyruklayan `kuyruklanan`
--    CTE'sinin `union all` zincirine, `delete from children`'DAN ÖNCE (aynı
--    kural — cascade satırları götürdükten sonra yol okunamaz), `generated_
--    documents` dalı EKLENİR. Gerisi (kısıtlama damgaları, silme, audit)
--    DEĞİŞMEDEN kopyalanır.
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
  -- satırları götürdükten sonra yollar okunamaz — sıra ZORUNLU). Beş eski
  -- kaynağa (child-photos/report-photos/class-media/documents×2), G89-C'de
  -- ALTINCI bir kaynak eklendi: document-pdf EF'inin ürettiği belgeler
  -- (`generated_documents.file_path`, aynı `documents` bucket'ı — child_
  -- documents/attendance_alerts İLE AYNI bucket adı). Tek insert…select…
  -- union all zinciri, `returning organization_id` bu statement'ın KENDİ
  -- ürettiği satırların org dağılımını YAKALAR (G26 düzeltme turu 1 —
  -- watermark sezgisi yerine).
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
    union all
    -- G89-C — document-pdf EF'inin ürettiği belgeler (üç kayıt formu +
    -- tahsilat makbuzu). `generated_documents` satırının KENDİSİ (metadata)
    -- `on delete cascade` ile `children` silinince zaten gider — burada
    -- yalnız Storage'daki DOSYANIN yolu kuyruklanır (silinmeden ÖNCE, satır
    -- hâlâ okunabilirken).
    select gd.organization_id, 'documents', gd.file_path
      from generated_documents gd
     where gd.child_id = any(v_ids)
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
  -- 6 D1 — bu migration'ın tüm fikri). `generated_documents.child_id` `on
  -- delete cascade` olduğu için bu satırlar BURADA gider (yollar zaten
  -- yukarıda kuyruklandı). `returning organization_id` GERÇEK silinen
  -- kümeyi yakalar — audit ve dönüş değeri BUNDAN türer, `v_ids` NİYET
  -- kümesinden DEĞİL (G26 düzeltme turu 1: eşzamanlı ikinci bir çağrı aynı
  -- v_ids'i seçip purge_queue'yu mükerrer doldurabilir, ama BU çağrının
  -- delete'i 0 satır bulursa audit da 0 yazar — "silindi" yalanı yapısal
  -- olarak imkansız hale gelir).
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
  -- yok) — ikisi de nullable. `action` katalogdan gelir (packages/shared/
  -- src/audit-actions.ts) — serbest metin YASAK. Eğer BU çağrının delete'i
  -- hiçbir satır bulmadıysa (v_count=0 — ör. eşzamanlı başka bir çağrı
  -- zaten silmiş) audit HİÇ YAZILMAZ.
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
-- pg_cron çağırır. Revoke/grant satırları önceki gövdedekiyle (20260821100000_
-- g26_haklar_kisitlama.sql:274-277) AYNEN tekrarlanır (`create or replace`
-- ACL'i zaten SIFIRLAMAZ — bu satırlar belgeleyici/savunmacı tekrardır).
revoke execute on function public.purge_departed_children() from public;
revoke execute on function public.purge_departed_children() from anon;
revoke execute on function public.purge_departed_children() from authenticated;
grant  execute on function public.purge_departed_children() to service_role;

-- pg_cron zamanlaması TEKRARLANMAZ — iş zaten kayıtlı (20260820110000), bu
-- migration `cron.schedule` ÇAĞIRMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_audit_actions(): 35 → 36 anahtar. Taban 20260924150000_g89_
--    aidat_kalemler.sql:1116-1158'in BİREBİR kopyası — önceki 35 anahtarın
--    sırası/yazımı AYNEN, sona `document.generated` eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export',
    'plan.created',
    'plan.activated',
    'plan.deactivated',
    'org.created',
    'plan.deleted',
    'trial_email.retried',
    'staff_member.imported',
    'parent.invited_bulk',
    'fee_adjustment.saved',
    'fee_adjustment.deleted',
    'invoice.items_updated',
    'document.generated'
  ]::text[];
$$;
-- ⚠ `create or replace` ACL'i SIFIRLAMAZ — mevcut hak (authenticated;
-- 20260924130000_g88_ice_aktarma_servis_aidat.sql) KORUNUR, yeniden
-- revoke/grant YAZILMAZ (G89-A düzeltme turu 1 dersiyle AYNI kalıp).
