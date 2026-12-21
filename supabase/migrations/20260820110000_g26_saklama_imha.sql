-- G26 Bölüm 5 Görev 2 — saklama ve imha zincirinin FİİLİ İMHA MOTORU:
-- `purge_departed_children()` + pg_cron kaydı. Kaynak: docs/audit/08-kvkk-
-- envanteri.md bulgu #1 ("silme zinciri kopuk" — tek yol `soft_delete_child`,
-- yalnız `children.deleted_at`'i doldurur, ilişkili tablolara/storage'a
-- dokunmaz), G26 Bölüm 5 Görev 2 görev kartı (Opus). ÖN KOŞUL: Görev 1
-- (`20260820100000_g26_saklama_sema.sql`) commit'lenmiş — bu migration onun
-- `retention_policies`/`purge_queue` tablolarını KULLANIR, dokunmaz.
--
-- İskelet: 20260804110000_consents.sql:294-320 (DEFINER + search_path +
-- İstanbul-günü değişkeni + küme-bazlı işlem + get diagnostics + return
-- v_count kalıbı), 20260804110000_consents.sql:325-335 (idempotent
-- unschedule bloğu + cron.schedule AYNEN), 20260816110000_g24_uyari_
-- tarama.sql:60-67 (pg_net yasağı gerekçe cümlesi kalıbı), :68-74 (GERİ ALMA
-- biçimi), 20260818130000_g26_maskeleme_log.sql:104-107 (grant dörtlüsü —
-- `PUBLIC` ile `anon` AYRI grantee).
--
-- R1 ÖN-DOĞRULAMA SONUCU (görev kartı §3.4 — BLOKLAYICI deney, kod
-- yazılmadan ÖNCE scratchpad ortamında koşuldu): `class_memberships` ve
-- `attendance_alerts`'in HER İKİSİ de `children`'a AYNI ilişki için İKİ FK
-- taşır — basit `child_id → children(id) on delete cascade` VE bileşik
-- `(organization_id, child_id) → children(organization_id, id)` NO ACTION
-- (20260815110000_g23_bilesik_fk_ve_nakil.sql:94-95, 20260816100000_g24_
-- uyari_sema.sql:216-217). Deney: fikstür (bir çocuk + bir class_membership
-- + bir attendance_alerts satırı) kurulup `delete from children where id=…`
-- ÇALIŞTIRILDI — HATASIZ geçti, her iki tablonun satırı da gitti (cascade
-- tetikleyicisi düşük OID'li olduğundan NO ACTION kontrolünden ÖNCE koşuyor
-- ve ifade sonunda kontrol boş küme görüyor). SONUÇ: aşağıdaki fonksiyon
-- `class_memberships`/`attendance_alerts` için AYRI bir ön-silme adımı
-- İÇERMEZ — tek `delete from children` yeterli. Bu davranışın normatif
-- kanıtı 72_g26_saklama.sql'deki R1 assert'idir (aşağıda, D bölümü).
--
-- DÜZELTME TURU 1 (kod incelemesi — Important + Minor, ikisi de bu turda
-- kapandı):
--   [Important] İlk taslakta audit satırı `delete from children`'DAN ÖNCE
--   yazılıyordu ve sayı `v_ids` NİYET kümesinden türüyordu (gerçek silinen
--   kümeden değil). Bu, eşzamanlı ikinci bir çağrıda şu yalanı üretebilirdi:
--   T2 aynı `v_ids`'i seçer, `purge_queue`'yu mükerrer doldurur, "1 çocuk
--   silindi" audit satırını yazar, SONRA `delete`'i 0 satır bulur (T1 zaten
--   silmiştir) ve 0 döner — audit kaydı ile dönüş değeri ayrışır, imha
--   kaydı YALAN söyler. ÇÖZÜM: hem storage-kuyruklama INSERT'i hem
--   `delete from children` artık `returning organization_id` ile org
--   dizilerini (`v_kuyruk_orgs`/`v_silinen_orgs`) YAKALAR; audit ve dönüş
--   değeri (`v_count`) SADECE bu gerçek-sonuç dizilerinden hesaplanır. Bu
--   düzeltme eski "watermark" (`purge_queue.id > v_watermark`) sezgisini VE
--   org-`for`-döngüsünü RETIRE eder — her iki sayı da artık kendi INSERT/
--   DELETE statement'ının DOĞRUDAN `returning` çıktısından gelir, stale
--   kuyruk kalıntısıyla karışma veya niyet/gerçek ayrışması riski yapısal
--   olarak ortadan kalkar.
--   [Minor] `report-photos` dalı (daily_reports.photo_urls unnest) diğer
--   dört dalın hepsindeki `is not null` süzgecinden YOKSUNDU — dizide bir
--   NULL eleman olsaydı `purge_queue.object_path not null` ihlali TÜM cron
--   koşusunu düşürürdü. `and op.object_path is not null` eklendi.
--
-- pg_net YOKTUR / KÖPRÜ KURULMAZ: bu projede `pg_net` uzantısı YOKTUR;
-- cron'dan Edge Function çağrılmaz, `net.http_post`/webhook köprüsü
-- KURULMAZ (mimari hüküm, 20260816110000_g24_uyari_tarama.sql:60-67 AYNI
-- gerekçeyle). Kuyruklanan storage yollarının fiilen silinmesi (Edge
-- Function) AYRI, bu görevin KAPSAMI DIŞI bir işin konusudur (karar D4,
-- Görev 1 başlığı).
--
-- İŞ LİSTESİ:
--   1. `purge_departed_children() returns integer` — DEFINER, İstanbul-günü
--      değişkeni, fail-safe hedef küme (retention_policies satırı YOKSA
--      veya retention_months null İSE o org'un hiçbir çocuğu hedefe girmez),
--      5 storage kaynağını `purge_queue`'ya kuyruklar (delete'ten ÖNCE), TEK
--      bulk `delete from children`, org başına TEK `audit_log('data.deleted')`
--      satırı — delete'ten SONRA, GERÇEK silinen kümeden (`returning`)
--      hesaplanır (diff YALNIZ sayı — PII yok), `return` silinen toplam
--      çocuk sayısı (o da `returning`'den — DÜZELTME TURU 1, aşağıda).
--   2. Grant dörtlüsü — `revoke execute … from public/anon/authenticated`
--      AYRI satırlar + `grant … to service_role`. `authenticated`'a ASLA
--      execute verilmez.
--   3. pg_cron kaydı — jobname `purge-departed-children`, schedule
--      `0 2 * * *` (UTC — İstanbul 05:00; mevcut 5 iş `30 0`/`0 1`/`15 1`/
--      `45 1`/`30 3` ile ÇAKIŞMAZ). İdempotent zamanlama (unschedule-varsa
--      + schedule).
--
-- GERİ ALMA (ters sırada):
--   select cron.unschedule('purge-departed-children');
--   drop function if exists public.purge_departed_children();
--   -- (pg_cron uzantısı BAŞKA işler tarafından da kullanılıyor — DROP EDİLMEZ)
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * Mevcut veri için backfill/toplu imha YAPILMAZ — bu migration yalnız
--     fonksiyonu/cron'u kaydeder, hiçbir DML çalıştırmaz (prod'da bugün
--     hiçbir org'un politika satırı yoktur → cron kayıtlı olacak ama fiilen
--     no-op çalışacaktır — karar D3, bilinçli).
--   * `retention_months` için kod içinde varsayılan ay değeri YOKTUR —
--     politikasız/NULL süreli org tamamen kapalı (fail-safe kapalı duruş).
--   * Storage'dan fiziksel dosya SİLİNMEZ — SQL'den storage nesnesi
--     silinemez, yollar yalnız `purge_queue`'ya KUYRUKLANIR (`delete from
--     storage.objects` YAZILMAZ — satırı siler, dosyayı bırakır, yanıltıcı
--     olurdu).
--   * `consents` satırlarına DOKUNULMAZ — FK'si olmadığından (polimorfik
--     `subject_id`, 20260804110000_consents.sql:47-59) imha sırasında
--     kendiliğinden korunur (R7 sigortası, aşağıdaki pgTAP'te normatif).
--   * `soft_delete_child`/`resolve_kvkk_request` DEĞİŞTİRİLMEZ (Görev 3'ün
--     kapsamı — bu fonksiyonlar bu migration'da OKUNMAZ/ÇAĞRILMAZ bile).
--   * `pg_net`/Edge Function köprüsü KURULMAZ (yukarıda gerekçelendirildi).
--   * `class_memberships`/`attendance_alerts` bileşik NO ACTION FK'lerine
--     cascade EKLENMEZ (G23/G24 kapsamı — R1 deneyi zaten gerek olmadığını
--     kanıtladı).

-- ════════════════════════════════════════════════════════════════════
-- 1. purge_departed_children() returns integer.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.purge_departed_children()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bugun        date := (now() at time zone 'Europe/Istanbul')::date;
  v_ids          uuid[];
  v_kuyruk_orgs  uuid[];
  v_silinen_orgs uuid[];
  v_count        integer;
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

  -- Sil — TEK bulk delete (R1 deneyi: cascade tetikleyicisi class_
  -- memberships/attendance_alerts'i AYNI ifadede önce temizler, bileşik NO
  -- ACTION kontrolü ifade sonunda boş küme görür). `consents` FK'siz olduğu
  -- için dokunulmadan kalır; `kvkk_requests` cascade ile GİDER (bilinçli).
  -- `returning organization_id` GERÇEK silinen kümeyi yakalar — audit ve
  -- dönüş değeri BUNDAN türer, `v_ids` NİYET kümesinden DEĞİL (DÜZELTME
  -- TURU 1: eşzamanlı ikinci bir çağrı aynı v_ids'i seçip purge_queue'yu
  -- mükerrer doldurabilir, ama BU çağrının delete'i 0 satır bulursa audit
  -- da 0 yazar — "silindi" yalanı yapısal olarak imkansız hale gelir).
  with silinen as (
    delete from children where id = any(v_ids) returning organization_id
  )
  select array_agg(organization_id) into v_silinen_orgs from silinen;

  v_count := coalesce(array_length(v_silinen_orgs, 1), 0);

  -- Audit — org başına TEK satır, delete'ten SONRA, GERÇEK silinen kümeden
  -- (v_silinen_orgs) hesaplanır. `kuyruklanan_dosya` AYNI ilkeyle bu
  -- fonksiyon çağrısının kendi kuyruklama statement'ının `returning`
  -- çıktısından (v_kuyruk_orgs) gelir — ikisi de org başına ÖNCEDEN
  -- gruplanıp join edilir (kartezyen çarpım riski yok). `diff` YALNIZ SAYI
  -- taşır — çocuk adı/soyadı/id listesi/veli bilgisi YAZILMAZ (imha
  -- kaydının kendisi yeni bir PII deposu olamaz). `actor_id = null` (cron,
  -- aktör yok), `entity_id = null` (tekil varlık yok) — ikisi de nullable
  -- (20260727223254_operations.sql:69-79). `action` katalogdan gelir
  -- (packages/shared/src/audit-actions.ts:52) — serbest metin YASAK. Eğer
  -- BU çağrının delete'i hiçbir satır bulmadıysa (v_count=0 — ör. eşzamanlı
  -- başka bir çağrı zaten silmiş) audit HİÇ YAZILMAZ.
  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    select s.org_id, null, 'data.deleted', 'children', null,
           jsonb_build_object('silinen_cocuk', s.n, 'kuyruklanan_dosya', coalesce(k.n, 0))
      from (select org_id, count(*) as n from unnest(v_silinen_orgs) as org_id group by org_id) s
      left join (select org_id, count(*) as n from unnest(v_kuyruk_orgs) as org_id group by org_id) k
        on k.org_id = s.org_id;
  end if;

  return v_count;
end;
$$;

-- ⚠ AYRI satırlar (`PUBLIC` ile `anon` ayrı grantee — biri revoke edilince
-- diğeri silinmez). `authenticated`'a ASLA verilmez — yalnız service_role/
-- pg_cron çağırır.
revoke execute on function public.purge_departed_children() from public;
revoke execute on function public.purge_departed_children() from anon;
revoke execute on function public.purge_departed_children() from authenticated;
grant  execute on function public.purge_departed_children() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. pg_cron zamanlaması — günlük UTC 02:00 (İstanbul 05:00). Mevcut 5 iş
--    `30 0`/`0 1`/`15 1`/`45 1`/`30 3` ile ÇAKIŞMAZ. İdempotent zamanlama:
--    önce jobname varsa unschedule (20260804110000_consents.sql:325-335
--    AYNEN).
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'purge-departed-children') then
    perform cron.unschedule('purge-departed-children');
  end if;
end;
$$;

select cron.schedule('purge-departed-children', '0 2 * * *',
                     $$select public.purge_departed_children()$$);
