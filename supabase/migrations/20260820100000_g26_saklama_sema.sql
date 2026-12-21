-- G26 Bölüm 5 Görev 1 — saklama ve imha zincirinin VERİ ZEMİNİ: `retention_
-- policies` (org başına, veri kategorisi başına saklama süresi) +
-- `purge_queue` (imha sırasında toplanacak storage yollarının kuyruğu).
-- Kaynak: docs/audit/08-kvkk-envanteri.md bulgu #1 (Kritik — "silme zinciri
-- kopuk": tek silme yolu `soft_delete_child`, yalnız `children.deleted_at`'i
-- doldurur, ilişkili tablolara/storage'a dokunmaz), G26 Bölüm 5 Görev 1 görev
-- kartı (Opus). İskelet: 20260816100000_g24_uyari_sema.sql:45-62 (başlık/
-- GERİ ALMA biçimi), :99-119 (tablo/RLS/dar-grant kalıbı), 20260819100000_
-- g26_riza_sema.sql:112-129 (mfa_aal2_kapisi RESTRICTIVE politika kalıbı,
-- gerekçe yorumu dahil), 20260818130000_g26_maskeleme_log.sql:99-101
-- (`PUBLIC` ile `anon` AYRI grantee — biri revoke edilince diğeri silinmez).
--
-- İŞ LİSTESİ:
--   1. `retention_policies` — org+kategori başına saklama süresi (ay). Tek
--      izinli kategori bugün için `'ayrilan_cocuk'` (kapalı liste — genişleme
--      ileride ayrı migration). `retention_months` NULLABLE, DEFAULT YOK:
--      NULL veya satırın hiç olmaması = imha KAPALI (fail-safe kapalı
--      duruş). `set_updated_at` trigger'ı bağlanır. RLS açık, YALNIZ SELECT
--      policy'si (`org.privacy` — owner) — yazma yolu YOK (Görev 3'ün
--      `save_retention_policy` DEFINER RPC'si).
--   2. `purge_queue` — imha sırasında silinecek storage (bucket/object_path)
--      yollarının kuyruğu, `processed_at is null` = bekliyor. `bucket`/
--      `object_path` serbest text (CHECK yok — bucket listesi genişleyebilir).
--      RLS açık, HİÇBİR policy yok (`authenticated` hiçbir satır göremez —
--      ekrana yalnız sayı, Görev 3'ün `get_retention_summary` DEFINER
--      RPC'si üzerinden gider).
--   3. Her iki tabloya `mfa_aal2_kapisi` RESTRICTIVE politikası (G25 Faz 2
--      zorunluluğu — `66_mfa_aal_politika.sql` kör-tarama bekçisi).
--   4. Grant dörtlüsü — `revoke all ... from public, anon` + tabloya özel
--      dar `grant`; `purge_queue`'da `authenticated`'a HİÇ grant YOK.
--
-- TRUNCATE NOTU: `revoke all ... from public, anon` TRUNCATE'i de kapsar
-- (GRANT katmanlı bir yetkidir); `pg_default_acl` platform gerçeği
-- (owner=postgres, şema=public → sahibi postgres olan HER yeni tabloya
-- authenticated'a TRUNCATE/REFERENCES/TRIGGER/MAINTAIN otomatik verilir)
-- 20260818110000_g26_truncate_revoke.sql:31-84'te açıklanmıştır — bu iki
-- yeni tablo `authenticated`'dan da AÇIKÇA `revoke all` aldığı için (Adım
-- 4/5) o otomatik TRUNCATE'ten baştan itibaren korunur, `drivers`/
-- `mfa_recovery_codes`/`legal_texts` kalıbıyla AYNI.
--
-- GERİ ALMA (ters sırada):
--   drop table if exists public.purge_queue;
--   drop table if exists public.retention_policies;
--   -- (mfa_aal2_kapisi/retention_policies_select politikaları, set_updated_at
--   --  trigger'ı, index'ler ve grant'lar tablolarla birlikte gider —
--   --  `set_updated_at` fonksiyonunun KENDİSİ bu migration'da OLUŞTURULMADI,
--   --  paylaşılan mevcut fonksiyondur, GERİ ALINMAZ; mfa_aal2_kapisi'nin
--   --  geri alınması G25'in kendi sigortasını [66_mfa_aal_politika.sql]
--   --  ETKİLEMEZ — o bekçi yalnız o anda var olan tabloları kör-tarar)
--   audit-actions.ts: 'retention.policy_updated' anahtarını listeden çıkar
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * Mevcut hiçbir satır SİLİNMEZ/ANONİMLEŞTİRİLMEZ — bu migration yalnız
--     iki BOŞ tablo açar, hiçbir DML çalıştırmaz.
--   * `children`/`consents`/`kvkk_requests` tablolarına DOKUNULMAZ (kolon/
--     FK/policy eklenmez/değiştirilmez).
--   * Hiçbir CRON kaydedilmez (`cron.schedule` çağrısı YOK) — Görev 2'nin işi.
--   * Hiçbir RPC/fonksiyon YAZILMAZ (`save_retention_policy`/
--     `get_retention_summary` Görev 3'ün işi).
--   * `retention_months`'a DEFAULT değer veya herhangi bir süre değeri
--     YAZILMAZ — süre hukukçu onayından SONRA kullanıcı tarafından girilir.
--   * `purge_queue` bu migration'da HİÇ İŞLENMEZ (kuyruktaki dosyayı fiilen
--     silen Edge Function ayrı bir görevin konusudur — karar D4).

-- ════════════════════════════════════════════════════════════════════
-- 1. retention_policies.
-- ════════════════════════════════════════════════════════════════════

create table retention_policies (
  organization_id uuid not null references organizations(id) on delete cascade,
  data_category text not null check (data_category in ('ayrilan_cocuk')),
  retention_months int check (retention_months between 1 and 120),   -- NULL = imha KAPALI
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (organization_id, data_category)
);

create trigger set_updated_at before update on public.retention_policies
  for each row execute function public.set_updated_at();

alter table retention_policies enable row level security;

create policy "retention_policies_select" on retention_policies
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy')
  );

-- ⚠ G25 Faz 2 ZORUNLULUĞU (20260817110000_g25_mfa_aal_politika.sql:26-31):
-- o migration'dan SONRA açılan HER yeni RLS'li tablo KENDİ `mfa_aal2_kapisi`
-- RESTRICTIVE politikasını eklemek ZORUNDADIR — bekçi (66_mfa_aal_politika.
-- sql, kör-tarama assert) bunu zorlar, eklenmezse test KIRILIR. Gövde
-- 20260819100000_g26_riza_sema.sql:123-129 ile BİREBİR. aal2 claim'i
-- olmayan/MFA'sı olmayan kullanıcılar (bu görevin tüm pgTAP fikstürü dahil)
-- `mfa_dogrulanmis_faktor_var()=false` dalından geçer — mevcut davranış
-- ETKİLENMEZ.
create policy mfa_aal2_kapisi on public.retention_policies
  as restrictive
  to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Yazma policy'si YOK — tek yazma yolu Görev 3'ün `save_retention_policy`
-- DEFINER RPC'sidir (`legal_texts`in DEFINER-yalnız-yazma duruşu AYNEN).
revoke all on table public.retention_policies from public, anon;
revoke all on table public.retention_policies from authenticated;
grant select on table public.retention_policies to authenticated;
grant all    on table public.retention_policies to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. purge_queue — `bucket`/`object_path` serbest text (CHECK YOK, bucket
--    listesi genişleyebilir; Görev 2 bilinen 4 bucket'ı yazacak). Bu
--    bölümde kuyruk İŞLENMEZ. `set_updated_at` trigger'ı BAĞLANMAZ (tabloda
--    `updated_at` kolonu yok — kayıt append + `processed_at` damgası,
--    `class_memberships` emsali). `authenticated`'a HİÇBİR policy/grant YOK
--    — RLS açık + policy yok = `authenticated` hiçbir satır göremez; ekrana
--    yalnız SAYI gider (Görev 3'ün `get_retention_summary` DEFINER RPC'si).
-- ════════════════════════════════════════════════════════════════════

create table purge_queue (
  id bigserial primary key,
  organization_id uuid not null references organizations(id) on delete cascade,
  bucket text not null,
  object_path text not null,
  enqueued_at timestamptz not null default now(),
  processed_at timestamptz
);
create index on purge_queue (organization_id) where processed_at is null;

alter table purge_queue enable row level security;

-- ⚠ `authenticated` için permissive policy YOK olsa BİLE bu RESTRICTIVE
-- politika eklenir (bekçi tablo bazlı tarar, policy varlığına bakmaz —
-- yukarıdaki `retention_policies` bloğundaki gerekçe AYNEN).
create policy mfa_aal2_kapisi on public.purge_queue
  as restrictive
  to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

revoke all on table public.purge_queue from public, anon;
revoke all on table public.purge_queue from authenticated;
grant all  on table public.purge_queue to service_role;
-- ⚠ `authenticated`'a HİÇBİR grant YOK (ekrana sayı DEFINER RPC ile gider).
