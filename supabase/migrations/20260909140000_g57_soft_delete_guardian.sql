-- G57 Dalga C Görev C1 (2.4, D4 kararı) — `soft_delete_guardian` RPC: veli
-- idari silme yolu. Bugüne kadar `guardians.deleted_at` dolduran HİÇBİR yol
-- yoktu (child_guardians bağı çocuk formundan kaldırılabiliyordu — RPC
-- upsert_child_with_guardians :605 — ama VELİ SATIRININ KENDİSİ hep kalırdı).
-- Bunun İKİ somut sonucu vardı:
--   (a) `resolve_kvkk_request`'in kendi-veri silme dalı (D6, 20260821110000_
--       g26_haklar_talep.sql:213-221) `guardians.deleted_at is not null`
--       kapısını hiçbir zaman GEÇEMİYORDU — veli "kendimi sil" talebi açıp
--       personel "işlendi" işaretlemek istediğinde RPC HER ZAMAN
--       'veli_silinmemis' ile reddediyordu (D4 kararı: bu görevin ürettiği
--       silme yolu tam olarak bu kapıyı gerçek duruma bağlar).
--   (b) Bağsız (hiçbir silinmemiş çocuğa bağı olmayan) bir veli kaydı
--       organizasyonda SÜRESİZ kalırdı — KVKK m.7/17 "gerekli olmayan
--       verinin silinmesi" talebine idari bir karşılığı yoktu.
--
-- Bağsızlık ön koşulu NEDEN VAR: `check_guardian_invariants` trigger'ı
-- (20260814120000_g22_vasi_kurallar.sql:75-143) yalnız `child_guardians`
-- satırlarının INSERT/UPDATE/DELETE'inde tetiklenir ve `children`/`guardians`
-- satırının `deleted_at` DOLU mu diye HİÇ bakmaz — bu RPC doğrudan `guardians`
-- satırını güncellediği için (child_guardians'a dokunmadan) trigger BU
-- ÇAĞRIDA HİÇ ATEŞLENMEZ. Yani bir veli, silinmemiş bir çocuğun TEK birincil/
-- yasal temsilcisi olsa bile, bu RPC onu sessizce silip çocuğu temsilcisiz
-- bırakabilirdi — trigger bunu YAKALAMAZ. Bu yüzden RPC kendi İÇİNDE açık bir
-- "silinmemiş çocuğa bağı var mı" kontrolü yapar (`veli_bagli`) ve bağlı
-- veliyi REDDEDER: soft-delete YALNIZ bağsız veli için güvenlidir. Bağı
-- kaldırma zaten var olan bir yoldur (çocuk formu → RPC gönderilmeyen bağı
-- siler) — idari kayıt silme bu görevin işidir, bağ yönetimi DEĞİL.
--
-- Kaynak/emsal: rol+aal2 kapı sırası `soft_delete_child` (20260812140000_
-- g20_lokasyon_yetki.sql:1258-1284, role_can 'child.create') + aal2 kapısının
-- BİREBİR metni `20260828190000_g38_enjeksiyon.sql:170-173` ("faktörsüz
-- muaf" — coalesce(aal,'aal1')='aal2' OR NOT mfa_dogrulanmis_faktor_var()).
-- Audit satırı `soft_delete_child`'ın kalıbı AYNEN (diff '{}'::jsonb — PII/
-- veli adı/serbest metin YAZILMAZ, §7.2c).
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu migration'ın KAPSAMI DIŞI):
--   * `resolve_kvkk_request`/`check_guardian_invariants`/`mfa_aal2_kapisi`
--     politikasına DOKUNULMAZ — yalnız TÜKETİLİR.
--   * `guardians_select`/`guardians_delete` RLS politikaları DEĞİŞTİRİLMEZ
--     (bu RPC SECURITY DEFINER'dır, RLS'i bypass eder — liste süzgeci
--     istemci tarafında `deleted_at is null` filtresiyle sağlanır, ör.
--     features/privacy/api.ts:81 `fetchConsentChildren` kalıbı; `kvkk_
--     requests` sorgusu guardian_id'ye göre filtrelemez, mevcut davranış).
--   * Bağı (child_guardians) SİLMEZ/DEĞİŞTİRMEZ — yalnız bağsız veliyi
--     kabul eder, bağlıyı REDDEDER.
--
-- GERİ ALMA: drop function if exists public.soft_delete_guardian(uuid, uuid);

create or replace function public.soft_delete_guardian(p_org uuid, p_guardian_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_org is null or p_guardian_id is null then raise exception 'gecersiz_girdi'; end if;

  -- Rol kapısı — soft_delete_child ile AYNI izin (child.create = owner/admin).
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  -- aal2 kapısı (faktörsüz muaf) — 20260828190000_g38_enjeksiyon.sql:170-173 BİREBİR.
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;

  select g.id into v_id from guardians g
   where g.id = p_guardian_id and g.organization_id = p_org and g.deleted_at is null
   for update;
  if not found then raise exception 'bulunamadi'; end if;

  -- BAĞSIZLIK ön koşulu: silinmemiş bir çocuğa bağı olan veli silinemez
  -- (check_guardian_invariants deleted_at'e bakmaz; bağ önce çocuk formundan
  -- kaldırılır — dosya başlığı yorumu).
  if exists (
    select 1 from child_guardians cg
      join children ch on ch.id = cg.child_id
     where cg.guardian_id = p_guardian_id and ch.deleted_at is null
  ) then
    raise exception 'veli_bagli';
  end if;

  update guardians set deleted_at = now() where id = v_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'guardian.deleted', 'guardian', v_id, '{}'::jsonb);
end;
$$;

revoke all on function public.soft_delete_guardian(uuid, uuid) from public, anon, authenticated;
grant execute on function public.soft_delete_guardian(uuid, uuid) to authenticated, service_role;
