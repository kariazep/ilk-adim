-- G26 Bölüm 6 Görev 3 — veri sahibi hakları zincirinin ÜÇÜNCÜ görevi: DIŞA
-- AKTARMA audit + veri paketinin kapsamının vaatle eşitlenmesi (D3/D4).
-- Velinin "veri paketini indir" düğmesi bugüne kadar HİÇBİR iz bırakmıyordu —
-- `veriPaketiIndir` (apps/web/src/features/parent-portal/api.ts) tamamen
-- istemci tarafında JSON Blob üretiyor, `data.exported` audit aksiyonu
-- katalogda hazırdı (packages/shared/src/audit-actions.ts:51) ama repoda
-- SIFIR kullanımı vardı. Bu migration YALNIZ audit altyapısını kurar
-- (`log_data_export`) — paketin kapsam genişlemesi (sağlık/mesaj/medya/...
-- ekleri) frontend katmanında yaşar (görev kartı §3.2), burada YENİ bir okuma
-- yolu AÇILMAZ; bu RPC hiçbir veri döndürmez.
--
-- Kaynak: G26 Bölüm 6 Görev 3 görev kartı (Opus) §3.1. İskelet: 20260818130000_
-- g26_maskeleme_log.sql:45-97,104-107 (`log_pii_view` — kapı sırası + grant
-- dörtlüsü BİREBİR şablon), 20260805110000_veli_portali_rpc.sql:145-147
-- (kimlik kapısı AYNEN), 20260821110000_g26_haklar_talep.sql:97-107
-- (`create_kvkk_request`'in YALNIZ p_child doluyken çalışan velilik-bağı
-- kapısının İKİ kontrolü AYNEN).
--
-- Kapı sırası (KESİN): 1) kimlik kapısı (guardian zinciri, auth.uid() →
-- guardians) 2) velilik-bağı kapısı (YALNIZ p_child_id DOLUYSA — org-korelasyon
-- + current_guardian_child_ids() üyeliği) 3) audit insert (dallı: p_child_id
-- doluysa 'child'/'veli_paketi', null ise 'guardian'/'veli_kendi_verisi').
--
-- `stable` İŞARETLENMEZ (audit_log'a YAZIYOR — `log_pii_view` başlık
-- yorumundaki AYNI gerekçe: salt-okuma değil). Lokasyon (kampüs) kapısı
-- BİLİNÇLİ EKLENMEZ — bu RPC veri döndürmez, `log_pii_view` gerekçesi AYNEN
-- (guard'ının tek işi çapraz-org/çöp log enjeksiyonunu engellemek, kampüs
-- daraltması meşru kullanıcıda fail-closed hata üretir, karşılığında hiçbir
-- ifşa engellemez).
--
-- Oran sınırı (rate limit) BİLİNÇLİ EKLENMEDİ: `rate_limit_hit` yalnız
-- `service_role`'e açık (20260803150000_rate_limit_fn.sql:41-42) ve depoda
-- istemciden çağrılan hiçbir DEFINER RPC'de oran sınırı emsali YOK
-- (`log_pii_view` de sınırsız çalışır) — `export:{org_id}` kovası v1.1 için
-- rezerve edilir, bu görevde açılmaz.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `data.exported` okul-geneli/personel export'una YAYILMAZ (v1.1).
--   * Excel/CSV formatı EKLENMEZ (paket formatı JSON kalır, Excel v1.1 rezervi).
--   * Storage imzalı URL / `signView` çağrısı / `storagePath` YAZILMAZ.
--   * Sağlık rıza kapısı ATLANMAZ — sağlık verisi YALNIZ `get_child_health_
--     summary` RPC'si üzerinden okunur (frontend katmanı, bu migration'ın
--     kapsamı değil).
--   * `upsert_child_with_guardians`'a DOKUNULMAZ.
--   * `guardians` için SOFT-DELETE eden bir yol AÇILMAZ.
--   * Hukuki metin/süre YAZILMAZ.
--
-- GERİ ALMA:
--   drop function if exists public.log_data_export(uuid, uuid);

-- ════════════════════════════════════════════════════════════════════
-- log_data_export(p_organization_id, p_child_id) — kapı sırası KESİN:
-- 1) kimlik kapısı 2) velilik-bağı kapısı (yalnız p_child_id doluyken)
-- 3) audit insert (dallı).
-- ════════════════════════════════════════════════════════════════════

create function public.log_data_export(p_organization_id uuid, p_child_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
begin
  -- Kimlik kapısı (veli zinciri) — 20260805110000_veli_portali_rpc.sql:145-147
  -- AYNEN.
  select id into v_guardian_id from guardians
   where organization_id = p_organization_id and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'yetkisiz'; end if;

  -- Velilik-bağı kapısı — YALNIZ p_child_id DOLUYSA çalışır (create_kvkk_
  -- request'in AYNI iki kontrolü, 20260821110000_g26_haklar_talep.sql:97-107).
  -- current_guardian_child_ids() org-agnostiktir — org-korelasyon kontrolü
  -- BİLİNÇLİ KORUNUR (SİLİNMEZ).
  if p_child_id is not null then
    if not exists (
      select 1 from children
       where id = p_child_id and organization_id = p_organization_id and deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;

    if p_child_id not in (select public.current_guardian_child_ids()) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Audit insert — dallı. PII/serbest metin YASAK, diff YALNIZ `kapsam`
  -- anahtarını taşır.
  if p_child_id is not null then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_organization_id, auth.uid(), 'data.exported', 'child', p_child_id,
            jsonb_build_object('kapsam', 'veli_paketi'));
  else
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_organization_id, auth.uid(), 'data.exported', 'guardian', v_guardian_id,
            jsonb_build_object('kapsam', 'veli_kendi_verisi'));
  end if;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (log_pii_view:104-107 birebir kalıbı — `PUBLIC` ile `anon` AYRI
-- grantee'dir, biri revoke edilince diğeri silinmez).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.log_data_export(uuid, uuid) from public;
revoke execute on function public.log_data_export(uuid, uuid) from anon;
revoke execute on function public.log_data_export(uuid, uuid) from authenticated;
grant  execute on function public.log_data_export(uuid, uuid) to authenticated, service_role;
