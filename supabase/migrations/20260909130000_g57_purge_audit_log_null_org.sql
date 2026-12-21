-- G57 Görev A4 (2.5) — NULL-org `audit_log` satırlarının imhası. Kaynak:
-- yol haritası Faz 2 (docs/superpowers/plans/2026-09-09-kalan-isler-yol-
-- haritasi.md §"Faz 2 — G57") + uygulama planı docs/superpowers/plans/
-- 2026-09-09-g57-kvkk-guvenlik-borcu.md "Görev A4".
--
-- GEREKÇE (G26 erişim-logu §7 Görev 4 K11) — mevcut `public.purge_audit_log()`
-- (20260822130000_g26_erisim_log_saklama.sql:279-326) join'i
-- `rp.organization_id = al.organization_id` üzerinden `retention_policies`
-- tablosuna bağlanır. `organization_id is null` olan satırlar (ör.
-- `consume_mfa_recovery_code`'un ürettiği kayıtlar, ya da bir organizasyon
-- silindiğinde `on delete set null` ile NULL'a düşen eski satırlar) BU
-- JOIN'E HİÇBİR ZAMAN GİRMEZ — org bazlı hiçbir saklama politikası bu
-- satırları asla kapsayamaz, dolayısıyla süresiz saklanırlar. Platform
-- seviyesinde (org'suz) bir saklama ayarı tablosu YOK; bu yüzden ayrı,
-- PARAMETRELİ bir fonksiyon eklenir.
--
-- TASARIM (U1 — 🔒 hukukçu süresi henüz gelmedi → varsayılan KAPALI):
-- mevcut `purge_audit_log()` gövdesine VE 'purge-audit-log' cron işine
-- DOKUNULMAZ. YENİ, parametreli, ZAMANLANMAMIŞ fonksiyon:
-- `public.purge_audit_log_null_org(p_months int) returns integer` —
-- `p_months` null ya da < 1 ise HİÇBİR ŞEY SİLMEDEN 0 döner (kapı
-- varsayılan KAPALI). `p_months` dolu VE ≥1 ise `organization_id is null
-- and created_at < now() - p_months ay` satırlarını siler ve org başına
-- değil TEK bir `data.deleted` audit izi bırakır (NULL-org, `actor_id`
-- null — cron/manuel platform işlemi, kullanıcı değil). `audit_log`'un
-- BEFORE UPDATE trigger'ı (`audit_log_degistirilemez`) bu DELETE'i
-- ENGELLEMEZ — DELETE trigger'ı hiç yok, imha meşru silmedir (D1/D6 ayrımı,
-- `purge_audit_log()` başlığındaki AYNI not). `action` katalogdan
-- ('data.deleted', packages/shared/src/audit-actions.ts) — katalog
-- DEĞİŞMEDİ; `diff` YALNIZ `{kategori, silinen}` taşır, PII/yol/serbest
-- metin YOK.
--
-- pg_cron ZAMANLAMASI BİLİNÇLİ OLARAK YAZILMAZ — U1 kararı (hukukçu
-- onaylı saklama süresi) gelene dek bu fonksiyon hiçbir yerden çağrılmaz;
-- yalnız `service_role` (manuel/Actions tetiklemesi) çalıştırabilir. U1
-- kararı geldiğinde TEK satırlık ayrı bir migration pg_cron'un zamanlama
-- kaydı fonksiyonunu ('purge-audit-log-null-org' iş adıyla, boş bir slotta,
-- `select public.purge_audit_log_null_org(<karar edilen ay>)` çağrısıyla)
-- ekler — bu migration'a GERİ DÖNÜP dokunulmaz.
--
-- GERİ ALMA: drop function if exists public.purge_audit_log_null_org(int);

create or replace function public.purge_audit_log_null_org(p_months int)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if p_months is null or p_months < 1 then
    return 0;   -- KAPALI (U1 🔒 hukukçu süresi gelene dek)
  end if;

  with silinen as (
    delete from audit_log al
     where al.organization_id is null
       and al.created_at < now() - (p_months * interval '1 month')
     returning al.id
  )
  select count(*) into v_count from silinen;

  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (null, null, 'data.deleted', 'audit_log', null,
            jsonb_build_object('kategori', 'platform_islem_kaydi', 'silinen', v_count));
  end if;

  return v_count;
end;
$$;

-- Mevcut `purge_audit_log()` İLE AYNI duruş: `authenticated`'a ASLA
-- verilmez — yalnız service_role/Actions tetiklemesi (G40 — teknik-
-- mimari.md §4.6, üçlü revoke).
revoke all on function public.purge_audit_log_null_org(int) from public, anon, authenticated;
grant execute on function public.purge_audit_log_null_org(int) to service_role;
-- pg_cron ZAMANLAMASI YOK (bilinçli — U1, yukarıdaki TASARIM notu).
