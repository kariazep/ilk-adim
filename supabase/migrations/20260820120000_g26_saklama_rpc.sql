-- G26 Bölüm 5 Görev 3 — saklama/imha zincirinin İNSAN KARARI KAPISI +
-- EKRAN RPC'leri: `resolve_kvkk_request` yeni sürümü (silme-doğrulama
-- kapısı) + `save_retention_policy` + `get_retention_summary`. Kaynak:
-- docs/audit/08-kvkk-envanteri.md bulgu #1'in ikinci yarısı ("silme talebi
-- çocuk hiç silinmeden 'işlendi' işaretlenebiliyor"), G26 Bölüm 5 Görev 3
-- görev kartı (Opus). Ön koşul: Görev 1-2 (20260820100000/110000) dalda —
-- bu migration `retention_policies`/`purge_queue` tablolarını ve
-- `purge_departed_children()`'ı KULLANIR, hiçbirine DOKUNMAZ.
--
-- İskelet: `resolve_kvkk_request` TABAN — 20260808130000_merkez_rpc_
-- uyelik.sql:1176-1220 (gövde BİREBİR, yalnız yeni kapı eklendi — aşağıya
-- bakınız; ESKİ tanımlardan [20260805110000:188-232, 20260730100000:295-315]
-- KOPYALANMADI — TABAN yalnız güncel tanımdır). jsonb tek-parametre
-- konvansiyonu — 20260819100000_g26_riza_sema.sql:157-176 (gerekçe
-- :160-172). Kapı sırası kalıbı — 20260818130000_g26_maskeleme_log.sql:
-- 45-97 (`log_pii_view`). Fail-open çalışma listesi kalıbı (`get_retention_
-- summary`) — 20260819140000_g26_riza_ui_rpc.sql:69-137 (`get_stale_
-- consents`, veri-minimizasyonu duruşu dahil). Grant dörtlüsü —
-- 20260818130000_g26_maskeleme_log.sql:104-107.
--
-- İŞ LİSTESİ:
--   1. `resolve_kvkk_request` YENİ sürüm — mevcut TÜM davranış (rol kapısı,
--      FOR UPDATE TOCTOU kilidi, durum/not biçim kapıları, UPDATE, audit)
--      AYNEN korunur; adım 4 (boş not) ile adım 5 (UPDATE) ARASINA TEK bir
--      DOĞRULAMA kapısı eklenir: `request_type='silme'` VE `p_status=
--      'islendi'` İSE çocuğun `children.deleted_at is not null` OLMASI
--      ZORUNLU, aksi halde `cocuk_silinmemis`. Otomatik silme YAPILMAZ
--      (insan kararı korunur — D6); bu yalnız bir DOĞRULAMA kapısıdır.
--      `reddedildi` (her tip) ve `duzeltme` (her statü) bu kapıya HİÇ girmez.
--   2. `save_retention_policy(p jsonb) returns void` — owner (`org.privacy`),
--      `retention_policies` upsert'i. `retention_months` NULL = imhayı
--      KAPAT. Audit `retention.policy_updated` (katalogda hazır, İLK
--      kullanıcısı — packages/shared/src/audit-actions.ts:300) — diff
--      yalnız kategori + eski/yeni ay (PII yok). ÜÇ KAPI YOK (KVKK istisnası).
--   3. `get_retention_summary(p_organization_id uuid) returns table (...)`
--      — owner, fail-open ÇALIŞMA LİSTESİ (hiçbir otomatik iş tetiklemez,
--      yalnız sayı döner). Eşik hesabı `purge_departed_children()`
--      (20260820110000_g26_saklama_imha.sql:115,132-134) İLE BİREBİR AYNI.
--      ÜÇ KAPI YOK. Ad/soyad/çocuk id'si YOK (veri minimizasyonu).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.get_retention_summary(uuid);
--   drop function if exists public.save_retention_policy(jsonb);
--   resolve_kvkk_request: önceki tanım 20260808130000_merkez_rpc_uyelik.sql:1176-1220
--     — oradan `create or replace function` ile geri yükle
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * Otomatik silme/imha çağrısı YOK — `resolve_kvkk_request` çocuğu
--     SİLMEZ, yalnız zaten silinmiş mi diye DOĞRULAR.
--   * `soft_delete_child` DEĞİŞTİRİLMEZ (bu migration'da OKUNMAZ/ÇAĞRILMAZ).
--   * `create_kvkk_request` (veli tarafı) DEĞİŞTİRİLMEZ.
--   * `retention_policies`'e varsayılan/kalıcı bir süre değeri YAZILMAZ.
--   * `purge_queue` bu migration'da İŞLENMEZ.
--   * `role_can` yeniden TANIMLANMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 1. resolve_kvkk_request — YENİ sürüm (silme-doğrulama kapısı). Gövde
--    20260808130000_merkez_rpc_uyelik.sql:1176-1220 İLE BİREBİR AYNI,
--    yalnız aşağıdaki TEK blok (adım 4-5 arası) EKLENDİ — imza AYNI.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_kvkk_request(p_org uuid, p_request uuid, p_status text, p_resolution_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req kvkk_requests%rowtype;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- FOR UPDATE: satır kilidi (Aşama 11 deseni — payments_overdue/
  -- effective_features/kura_islem_rpc/borc_turu AYNI sınıf TOCTOU riski:
  -- kilit olmadan iki eşzamanlı resolve çağrısı aynı 'bekliyor' satırı
  -- görüp ikisi de status kontrolünü geçebilir; ikinci COMMIT birinciyi
  -- SESSİZCE ezer). `for update` ikinci bağlantıyı BİRİNCİ COMMIT/ROLLBACK
  -- edene dek bekletir (düzeltme turu 1 Important 2).
  select * into v_req from kvkk_requests
   where id = p_request and organization_id = p_org and status = 'bekliyor'
   for update;
  if not found then raise exception 'gecersiz_girdi'; end if;

  if p_status not in ('islendi','reddedildi') then
    raise exception 'gecersiz_girdi';
  end if;

  if coalesce(trim(p_resolution_note), '') = '' then
    raise exception 'gecersiz_girdi';
  end if;

  -- G26 Bölüm 5 (D6) — silme talebi "işlendi" denmeden ÖNCE çocuğun gerçekten
  -- silinmiş olması ZORUNLU. Otomatik silme YAPILMAZ (insan kararı korunur);
  -- bu yalnız bir DOĞRULAMA kapısıdır. `v_req` yukarıda `kvkk_requests%
  -- rowtype` olarak zaten çekilmiştir — ek sorgu GEREKMEZ (`v_req.child_id`
  -- aşağıdaki audit diff'inde de kullanılır). fail-closed `exists`: çocuk
  -- satırı hiç yoksa (zaten hard-delete edilmişse) VEYA `p_org`'dan BAŞKA
  -- bir org'a aitse `exists` false döner ve kapı KAPANIR — `NOT IN`
  -- KULLANILMADI. `reddedildi` (her tip) ve `duzeltme` (her statü) bu
  -- kapıya HİÇ girmez.
  if v_req.request_type = 'silme' and p_status = 'islendi' then
    if not exists (
      select 1 from children ch
       where ch.id = v_req.child_id
         and ch.organization_id = p_org
         and ch.deleted_at is not null
    ) then
      raise exception 'cocuk_silinmemis';
    end if;
  end if;

  update kvkk_requests
     set status = p_status,
         resolution_note = p_resolution_note,
         resolved_at = now(),
         resolved_by = auth.uid()
   where id = p_request and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'kvkk_request.resolved', 'kvkk_request', p_request,
          jsonb_build_object('status', p_status, 'resolution_note', p_resolution_note,
                              'request_type', v_req.request_type, 'child_id', v_req.child_id));
end;
$$;

-- Grant — house-style AÇIK yeniden yazım (imza değişmediği için `create or
-- replace` grant'ları düşürmez, ama emsal 20260819140000_g26_riza_ui_rpc.sql:
-- 132-137 açık grant bloğu ister). Grantee kümesi ÖNCEKİYLE (20260805110000_
-- veli_portali_rpc.sql:248-249) AYNI — authenticated + service_role.
revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from public;
revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from anon;
revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from authenticated;
grant  execute on function public.resolve_kvkk_request(uuid, uuid, text, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. save_retention_policy(p jsonb) returns void — owner (`org.privacy`),
--    `retention_policies` upsert'i. Kapı sırası kart §3.3 BAĞLAYICI: 1) p
--    null 2) organization_id cast 3) data_category 4) retention_months
--    aralığı 5) rol. ÜÇ KAPI YOK (KVKK istisnası — 20260804110000_
--    consents.sql:7-12, 20260819140000_g26_riza_ui_rpc.sql:92 AYNI
--    gerekçe: "KVKK yükümlülüğü çekirdek bir yasal zorunluluktur; aboneliği
--    bitse bile bir okulun saklama politikasını yönetme yeteneği
--    KAPATILAMAZ" — bilinçli sapma, denetimde "unutulmuş kapı" sanılmasın).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_retention_policy(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_kategori text := p->>'data_category';
  v_ay int;
  v_eski_ay int;
begin
  -- KAPI 1: p null.
  if p is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: organization_id — cast-sarma dörtlüsü (20260819140000_g26_riza_
  -- ui_rpc.sql:180-183 `save_application` AYNEN — jsonb'den ::uuid çekerken
  -- tip hatasını YAKALAR, ham Postgres hatası istemciye SIZMAZ).
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3: data_category — kapalı liste (`retention_policies` CHECK'inin
  -- AYNASI, savunma derinliği — CHECK kaldırılmaz).
  if v_kategori is null or v_kategori <> 'ayrilan_cocuk' then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: retention_months — NULL (imha KAPALI) veya 1..120 (`retention_
  -- policies` CHECK'inin AYNASI). Aynı cast-sarma dörtlüsü; `nullif(...,'')`
  -- boş string'i NULL'a çevirir (anahtar hiç gönderilmemiş VEYA jsonb null
  -- İSE `p->>'retention_months'` zaten NULL'dır — her iki yol da imhayı
  -- KAPATIR).
  begin
    v_ay := nullif(p->>'retention_months', '')::int;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_ay is not null and (v_ay < 1 or v_ay > 120) then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 5: rol → 'org.privacy' (YALNIZ owner) → aksi 'yetkisiz'. Çapraz-org
  -- çağrısı da buraya düşer (current_role null → '' → yetkisiz, bilgi
  -- sızdırmaz).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 6: ÜÇ KAPI YOK — yukarıdaki başlık gerekçesi.

  select rp.retention_months into v_eski_ay
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = v_kategori;

  insert into retention_policies (organization_id, data_category, retention_months, updated_by, updated_at)
  values (v_org, v_kategori, v_ay, auth.uid(), now())
  on conflict (organization_id, data_category)
  do update set retention_months = excluded.retention_months,
                updated_by = excluded.updated_by,
                updated_at = now();

  -- `action` katalogdan — 'retention.policy_updated' (packages/shared/src/
  -- audit-actions.ts:300, Görev 1'den beri hazır, bu RPC İLK kullanıcısı).
  -- Serbest metin YASAK. `diff` PII TAŞIMAZ — yalnız kategori + eski/yeni
  -- ay değeri (`v_eski_ay` upsert'ten ÖNCE okundu, satır yoksa NULL).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'retention.policy_updated', 'retention_policy', null,
          jsonb_build_object('data_category', v_kategori, 'eski_ay', v_eski_ay, 'yeni_ay', v_ay));
end;
$$;

revoke execute on function public.save_retention_policy(jsonb) from public;
revoke execute on function public.save_retention_policy(jsonb) from anon;
revoke execute on function public.save_retention_policy(jsonb) from authenticated;
grant  execute on function public.save_retention_policy(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. get_retention_summary(p_organization_id uuid) — owner (`org.privacy`),
--    fail-open ÇALIŞMA LİSTESİ (`get_stale_consents` kalıbı, 20260819140000_
--    g26_riza_ui_rpc.sql:69-137 AYNEN). Otomatik hiçbir iş YAPMAZ, yalnız
--    sayı döner. ÜÇ KAPI YOK — `save_retention_policy` İLE AYNI KVKK
--    istisnası. VERİ MİNİMİZASYONU: dönüşte ad/soyad/çocuk id'si YOKTUR —
--    yalnız sayılar ve iki zaman damgası.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_retention_summary(p_organization_id uuid)
returns table (
  retention_months int,
  politika_guncellendi timestamptz,
  imha_bekleyen int,
  yaklasan int,
  ayrilmis_silinmemis int,
  kuyruk_bekleyen int,
  son_imha_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_ay int;
  v_guncellendi timestamptz;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;
  -- ÜÇ KAPI YOK — save_retention_policy İLE AYNI KVKK istisnası.

  select rp.retention_months, rp.updated_at into v_ay, v_guncellendi
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = 'ayrilan_cocuk';

  return query
  select
    v_ay,
    v_guncellendi,
    -- imha_bekleyen: süresi DOLMUŞ, deleted_at is not null çocuk sayısı.
    -- Eşik `purge_departed_children()` (20260820110000_g26_saklama_imha.
    -- sql:115,132-134) İLE BİREBİR AYNI ifade — iki yerin sapması ekranda
    -- yalan sayı üretir. `retention_months is null` İSE (imha KAPALI) 0
    -- döner — "bekleyen" kavramı yoktur (kart §3.4 kararı).
    case when v_ay is null then 0 else (
      select count(*)::int from children ch
       where ch.organization_id = v_org
         and ch.deleted_at is not null
         and (ch.deleted_at at time zone 'Europe/Istanbul')::date + (v_ay * interval '1 month') <= v_bugun
    ) end,
    -- yaklasan: deleted_at is not null AMA süresi HENÜZ dolmamış. Aynı
    -- karar: retention_months null İSE 0.
    case when v_ay is null then 0 else (
      select count(*)::int from children ch
       where ch.organization_id = v_org
         and ch.deleted_at is not null
         and (ch.deleted_at at time zone 'Europe/Istanbul')::date + (v_ay * interval '1 month') > v_bugun
    ) end,
    -- ayrilmis_silinmemis: status='left' VE deleted_at is null (bilgi —
    -- imha EDİLMEZ; retention_months'tan BAĞIMSIZ, imha kapalıyken de sayılır).
    (select count(*)::int from children ch
      where ch.organization_id = v_org and ch.status = 'left' and ch.deleted_at is null),
    -- kuyruk_bekleyen: purge_queue processed_at is null satır sayısı.
    (select count(*)::int from purge_queue pq
      where pq.organization_id = v_org and pq.processed_at is null),
    -- son_imha_at: son 'data.deleted' audit_log satırının created_at'i.
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
      order by al.created_at desc limit 1);
end;
$$;

revoke execute on function public.get_retention_summary(uuid) from public;
revoke execute on function public.get_retention_summary(uuid) from anon;
revoke execute on function public.get_retention_summary(uuid) from authenticated;
grant  execute on function public.get_retention_summary(uuid) to authenticated;
