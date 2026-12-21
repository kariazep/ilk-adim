-- G26 Bölüm 7 Görev 4 — `audit_log` saklama altyapısı (süre 🔒 hukukçuda,
-- prod İNERT) (D6). Kaynak: docs/audit/08-kvkk-envanteri.md bulgu #1'in
-- "işlem günlüğü" kanadı, G26 Bölüm 7 Görev 4 görev kartı (Opus) §2. Ön
-- koşul: Görev 1-3 (20260822100000/110000/120000) dalda — bu migration
-- `retention_policies`'in kapalı listesini genişletir, `save_retention_
-- policy`/`get_retention_summary`'yi (20260820120000_g26_saklama_rpc.sql)
-- genişletir, `purge_audit_log()` + cron EKLER.
--
-- İskelet: `save_retention_policy`/`get_retention_summary` gövdeleri
-- 20260820120000_g26_saklama_rpc.sql:148-225/241-313 İLE BİREBİR (yalnız
-- işaretli yerler değişti); `purge_audit_log()` iskeleti 20260820110000_
-- g26_saklama_imha.sql:108-243 (`purge_departed_children` — DEFINER +
-- returning sayımı + org başına TEK audit satırı + idempotent cron kaydı
-- kalıbı).
--
-- İŞ LİSTESİ:
--   1. `retention_policies.data_category` CHECK'i 'islem_kaydi' ile
--      genişletildi (constraint ADI aynı kalır — 72_g26_saklama.sql'in
--      hata-mesajı assert'leri metinle eşleşiyor).
--   2. `save_retention_policy` — yalnız KAPI 3 (data_category) dar
--      güncellendi, imza `(jsonb)` DEĞİŞMEDİ (`create or replace` yeterli).
--   3. `get_retention_summary` — DROP + CREATE (kolon kümesi değişti, aksi
--      halde 42P13). TEK satır şekli KORUNUR (kolon eklenir, satır DEĞİL);
--      dört yeni `islem_kaydi_*` kolonu eklendi; mevcut `son_imha_at`
--      `entity_type='children'` ile DARALTILDI (yeni kolon 'audit_log'
--      süzer — ikisi karışmasın).
--   4. `purge_audit_log()` — DEFINER, yalnız `islem_kaydi` politikası DOLU
--      (retention_months not null) org'ları işler; prod'da BUGÜN hiçbir
--      org'un böyle bir satırı olmadığından fiilen İNERT (D3, bilinçli).
--      pg_cron `15 2 * * *` (boş slot).
--
-- GERİ ALMA (ters sırada):
--   select cron.unschedule('purge-audit-log');
--   drop function if exists public.purge_audit_log();
--   drop function if exists public.get_retention_summary(uuid);   -- + 20260820120000:241-313 gövdesini geri uygula
--   -- save_retention_policy: 20260820120000:148-225 gövdesini geri uygula
--   alter table public.retention_policies drop constraint retention_policies_data_category_check;
--   alter table public.retention_policies add constraint retention_policies_data_category_check
--     check (data_category in ('ayrilan_cocuk'));
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `ayrilan_cocuk` yoluna / `purge_departed_children`'a DOKUNULMAZ.
--   * `audit_log`'un UPDATE trigger'ına (`audit_log_degistirilemez`)
--     istisna açılmaz, bir DELETE trigger'ı da EKLENMEZ — imha MEŞRU
--     SİLMEDİR, değiştirme değildir (D1/D6 ayrımı, G26 Bölüm 7 Görev 1).
--   * `retention_months`'a DEFAULT değer / önerilen süre YAZILMAZ (🔒
--     hukukçu) — NULL = imha KAPALI duruşu AYNEN korunur.
--   * Hiçbir mevcut satır silinir/anonimleştirilmez — bu migration yalnız
--     fonksiyonu/cron'u kaydeder, hiçbir DML çalıştırmaz. Prod'da bugün
--     hiçbir org'un `islem_kaydi` politikası yoktur → cron kayıtlı olacak
--     ama fiilen no-op çalışacaktır (D3, `purge_departed_children` İLE AYNI
--     bilinçli duruş).

-- ════════════════════════════════════════════════════════════════════
-- 1. CHECK genişletmesi.
-- ════════════════════════════════════════════════════════════════════

alter table public.retention_policies
  drop constraint retention_policies_data_category_check;
alter table public.retention_policies
  add constraint retention_policies_data_category_check
  check (data_category in ('ayrilan_cocuk', 'islem_kaydi'));

-- ════════════════════════════════════════════════════════════════════
-- 2. save_retention_policy — DAR güncelleme (yalnız KAPI 3). Gövde
--    20260820120000_g26_saklama_rpc.sql:148-225 İLE BİREBİR AYNI.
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
  -- AYNASI, savunma derinliği — CHECK kaldırılmaz). G26 Bölüm 7 Görev 4:
  -- 'islem_kaydi' eklendi (D6). `not in` YASAK (fail-closed disiplini) —
  -- açık OR biçimi kullanılır.
  if v_kategori is null
     or not (v_kategori = 'ayrilan_cocuk' or v_kategori = 'islem_kaydi') then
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

  -- KAPI 6: ÜÇ KAPI YOK — save_retention_policy'nin daimi KVKK istisnası.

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
  -- audit-actions.ts:304). Serbest metin YASAK. `diff` PII TAŞIMAZ — yalnız
  -- kategori + eski/yeni ay değeri (`v_eski_ay` upsert'ten ÖNCE okundu,
  -- satır yoksa NULL).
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
-- 3. get_retention_summary — DROP + CREATE, kolon kümesi genişledi.
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.get_retention_summary(uuid);
-- Gerekçe: `returns table (...)` kolon kümesi değiştiği için `create or
-- replace` `42P13 cannot change return type of existing function` ile
-- düşer. `drop` ACL'leri de siler → grant dörtlüsü aşağıda ZORUNLU olarak
-- yeniden yazılır (72_g26_saklama.sql:1018-1021 bu duruşu kilitler).

create function public.get_retention_summary(p_organization_id uuid)
returns table (
  retention_months int,
  politika_guncellendi timestamptz,
  imha_bekleyen int,
  yaklasan int,
  ayrilmis_silinmemis int,
  kuyruk_bekleyen int,
  son_imha_at timestamptz,
  islem_kaydi_ay int,
  islem_kaydi_satir int,
  islem_kaydi_imha_bekleyen int,
  islem_kaydi_son_imha_at timestamptz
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
  v_islem_ay int;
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

  -- G26 Bölüm 7 Görev 4 — ikinci politika okuması, 'islem_kaydi' kategorisi.
  select rp.retention_months into v_islem_ay
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = 'islem_kaydi';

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
    -- son_imha_at: son ÇOCUK imhası. G26 Bölüm 7 Görev 4 — `purge_audit_log`
    -- de 'data.deleted' yazdığı için entity_type DARALTMASI ZORUNLU; olmazsa
    -- bu alan audit imhasının zamanını gösterir (sessiz regresyon).
    -- purge_departed_children entity_type='children' yazar
    -- (20260820110000:206).
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
        and al.entity_type = 'children'
      order by al.created_at desc limit 1),
    -- ── G26 Bölüm 7 Görev 4 — "işlem günlüğü (audit)" kategorisinin dört
    --    yeni alanı. ──────────────────────────────────────────────────────
    v_islem_ay,
    -- islem_kaydi_satir: org'un TOPLAM audit_log satır sayısı (bilgi).
    (select count(*)::int from audit_log al where al.organization_id = v_org),
    -- islem_kaydi_imha_bekleyen: eşiği GEÇMİŞ satır sayısı. Eşik ifadesi
    -- `purge_audit_log()` İLE BİREBİR AYNI olmalı — sapma ekranda yalan
    -- sayı üretir (imha_bekleyen ile purge_departed_children arasındaki AYNI
    -- kural, 20260820120000:277-281). NULL süre → 0 ("bekleyen" kavramı yoktur).
    case when v_islem_ay is null then 0 else (
      select count(*)::int from audit_log al
       where al.organization_id = v_org
         and al.created_at < now() - (v_islem_ay * interval '1 month')
    ) end,
    -- islem_kaydi_son_imha_at: son AUDIT imhası (entity_type='audit_log' —
    -- yukarıdaki son_imha_at'in 'children' daraltmasının AYNASI, ters yönde).
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
        and al.entity_type = 'audit_log'
      order by al.created_at desc limit 1);
end;
$$;

revoke execute on function public.get_retention_summary(uuid) from public;
revoke execute on function public.get_retention_summary(uuid) from anon;
revoke execute on function public.get_retention_summary(uuid) from authenticated;
grant  execute on function public.get_retention_summary(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. purge_audit_log() — DEFINER, prod'da İNERT.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.purge_audit_log()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_silinen_orgs uuid[];
  v_count int;
begin
  -- Yalnız `islem_kaydi` satırı DOLU (retention_months not null) olan org'lar
  -- işlenir. Prod'da hiçbir org satırı OLMAYACAĞI için bu yol İNERTTİR
  -- (süre 🔒 hukukçu onayından sonra kullanıcı girer). NULL süre = imha KAPALI.
  --
  -- ⚠ G26 Bölüm 7 Görev 1 çaprazı: audit_log'un BEFORE UPDATE trigger'ı
  -- (audit_log_degistirilemez) bu DELETE'i ENGELLEMEZ — DELETE trigger'ı
  -- BİLEREK konulmadı: imha MEŞRU SİLMEDİR, değiştirme değildir (D1/D6).
  --
  -- Silinen satır sayımı `returning`ten türer (NİYET kümesinden DEĞİL) —
  -- "silindi" yalanı yapısal olarak imkansız (20260820110000:180-190 dersi).
  with silinen as (
    delete from audit_log al
     using retention_policies rp
     where rp.organization_id = al.organization_id
       and rp.data_category = 'islem_kaydi'
       and rp.retention_months is not null
       and al.created_at < now() - (rp.retention_months * interval '1 month')
     returning al.organization_id
  )
  select array_agg(organization_id) into v_silinen_orgs from silinen;

  v_count := coalesce(array_length(v_silinen_orgs, 1), 0);

  -- Audit — org başına TEK satır, DELETE'ten SONRA, GERÇEK silinen kümeden.
  -- diff YALNIZ SAYI + kategori taşır (PII YOK). actor_id null (cron),
  -- entity_id null. `action` katalogdan: 'data.deleted' (audit-actions.ts:52).
  -- entity_type = 'audit_log' — get_retention_summary'nin iki "son imha"
  -- kolonunu AYIRAN alan budur, DEĞİŞTİRME.
  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    select s.org_id, null, 'data.deleted', 'audit_log', null,
           jsonb_build_object('kategori', 'islem_kaydi', 'silinen', s.n)
      from (select org_id, count(*) as n from unnest(v_silinen_orgs) as org_id group by org_id) s;
  end if;

  return v_count;
end;
$$;

-- ⚠ Kendi imha satırını silme tuzağı: DELETE, `data.deleted` satırının
-- kendisinden ÖNCE koşar (aynı ifade), dolayısıyla yeni yazılan audit
-- satırı bu turda silinmez. Bir sonraki turda eşiği geçerse silinebilir —
-- bu KABUL EDİLEN davranıştır (saklama politikası kendi kayıtlarına da
-- uygulanır).

-- ⚠ AYRI satırlar. `authenticated`'a ASLA verilmez — yalnız service_role/pg_cron.
revoke execute on function public.purge_audit_log() from public;
revoke execute on function public.purge_audit_log() from anon;
revoke execute on function public.purge_audit_log() from authenticated;
grant  execute on function public.purge_audit_log() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. pg_cron — boş slot `15 2`. Dolu slotlar `30 0`/`0 1`/`15 1`/`45 1`/
--    `0 2`/`30 3` — `15 2` ÇAKIŞMAZ (teyit edildi).
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'purge-audit-log') then
    perform cron.unschedule('purge-audit-log');
  end if;
end;
$$;

select cron.schedule('purge-audit-log', '15 2 * * *',
                     $$select public.purge_audit_log()$$);
