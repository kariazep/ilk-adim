-- G30 Faz 5/C — 'on_kayit_basvurusu' saklama kategorisi (K-C12).
--
-- ⚠ BİRİM NOTU (Opus kararı, tartışma yok): kullanıcı kararı "30 GÜN"dür;
-- ancak retention_policies.retention_months AY birimlidir (20260820100000_
-- g26_saklama_sema.sql:71-75, check between 1 and 120). `30` yazmak 30 AY
-- demek olurdu — ciddi hata. Bu yüzden **1 ay (≈30 gün)** yazılır; bu
-- yaklaştırma burada VE görev raporunda AÇIKÇA belgelenir. Gün-hassas
-- saklama ayrı bir görevin konusudur, bu kartta 1 ay uygulanır.
--
-- Kategori genişletme kalıbı: 20260822130000_g26_erisim_log_saklama.sql:
-- 54-62 (drop constraint → add constraint, GENİŞ liste) AYNEN.
-- save_retention_policy DAR güncelleme kalıbı: aynı dosya :69-154 AYNEN.
-- "Yeni org → otomatik satır" trigger kalıbı: 20260812100000_g20_lokasyon_
-- kolonlar.sql:60-69 (`create_default_location`/`org_default_location` —
-- S1, "yeni org → otomatik Merkez") AYNEN, hedef tablo/satır DEĞİŞTİ.
-- `purge_prereg_submissions()` iskeleti: 20260822130000:279-338
-- (`purge_audit_log` — DEFINER + returning sayımı + org başına TEK audit
-- satırı + idempotent cron kaydı) AYNEN.
--
-- İŞ LİSTESİ:
--   1. retention_policies.data_category CHECK'i 'on_kayit_basvurusu' ile
--      genişletildi (constraint ADI aynı kalır).
--   2. Mevcut TÜM org'lara retention_months=1 satırı (`on conflict do
--      nothing` — panelden zaten değiştirilmiş bir org'un tercihi EZİLMEZ).
--   3. Yeni org'lar için trigger (organizations AFTER INSERT) — aynı satırı
--      otomatik ekler (A2 "yeni org → otomatik Merkez" emsali AYNEN).
--   4. save_retention_policy — yalnız KAPI 3 (data_category) dar
--      güncellendi, imza (jsonb) DEĞİŞMEDİ (`create or replace` yeterli).
--   5. purge_prereg_submissions() — DEFINER, created_at eşiği GEÇMİŞ VE
--      status <> 'kabul' (kabul edilmiş başvuru applications'a bağlıdır,
--      kayıt izi gibi KORUNUR — imha EDİLMEZ) satırları HARD-DELETE eder
--      (purge_departed_children/purge_audit_log İLE AYNI "gerçek imha"
--      ilkesi — prereg_submissions.deleted_at bu görevde HİÇBİR RPC
--      TARAFINDAN yazılmaz, yalnız standart RLS-gizleme idiomunun
--      gelecekteki bir "Sil" eylemi için hazır bekleyen kolonu; purge
--      sorgusu YİNE DE `deleted_at is null` süzer — `prereg_submissions_
--      saklama_idx` kısmi indeksiyle BİREBİR eşleşir). pg_cron `45 2 * * *`
--      (boş slot — mevcut yedi iş `30 0`/`0 1`/`15 1`/`45 1`/`0 2`/`15 2`/
--      `30 3` ile ÇAKIŞMAZ).
--
-- GERİ ALMA (ters sırada):
--   select cron.unschedule('purge-prereg-submissions');
--   drop function if exists public.purge_prereg_submissions();
--   -- save_retention_policy: 20260822130000:69-154 gövdesini geri uygula
--   drop trigger if exists org_default_prereg_retention on public.organizations;
--   drop function if exists public.create_default_prereg_retention();
--   delete from retention_policies where data_category = 'on_kayit_basvurusu';
--   alter table public.retention_policies drop constraint retention_policies_data_category_check;
--   alter table public.retention_policies add constraint retention_policies_data_category_check
--     check (data_category in ('ayrilan_cocuk','islem_kaydi'));
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * get_retention_summary'ye YENİ kolon EKLENMEZ (kart §1 madde 5 listesi
--     bunu içermiyor) — /settings/privacy panelinin ön-kayıt saklama
--     özetini göstermesi Adım 2/sonraki görevin işi.
--   * retention_months'a DEFAULT/önerilen süre YAZILMAZ değil — TERSİNE, bu
--     kategori İÇİN varsayılan BİLEREK 1 (açık — 20260820110000'in
--     "ayrilan_cocuk NULL=kapalı" duruşundan FARKLI): ön-kayıt kimliksiz
--     veri toplar, imha varsayılan AÇIK olmalı (fail-closed veri
--     minimizasyonu) — panel isterse NULL'a çekip kapatabilir.

-- ════════════════════════════════════════════════════════════════════
-- 1. CHECK genişletmesi.
-- ════════════════════════════════════════════════════════════════════

alter table public.retention_policies
  drop constraint retention_policies_data_category_check;
alter table public.retention_policies
  add constraint retention_policies_data_category_check
  check (data_category in ('ayrilan_cocuk', 'islem_kaydi', 'on_kayit_basvurusu'));

-- ════════════════════════════════════════════════════════════════════
-- 2. Mevcut org'lara 1 aylık politika satırı.
-- ════════════════════════════════════════════════════════════════════

insert into retention_policies (organization_id, data_category, retention_months, updated_by, updated_at)
select o.id, 'on_kayit_basvurusu', 1, null, now()
from organizations o
on conflict (organization_id, data_category) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- 3. Yeni org → otomatik 1 aylık ön-kayıt saklama politikası.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_default_prereg_retention()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into retention_policies (organization_id, data_category, retention_months)
  values (new.id, 'on_kayit_basvurusu', 1)
  on conflict (organization_id, data_category) do nothing;
  return new;
end; $$;

create trigger org_default_prereg_retention after insert on public.organizations
  for each row execute function public.create_default_prereg_retention();

-- ════════════════════════════════════════════════════════════════════
-- 4. save_retention_policy — DAR güncelleme (yalnız KAPI 3). Gövde
--    20260822130000_g26_erisim_log_saklama.sql:69-149 İLE BİREBİR AYNI.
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
  if p is null then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3: data_category — kapalı liste (CHECK'in AYNASI). G30 Faz 5/C:
  -- 'on_kayit_basvurusu' eklendi (K-C12). `not in` YASAK — açık OR biçimi.
  if v_kategori is null
     or not (v_kategori = 'ayrilan_cocuk' or v_kategori = 'islem_kaydi' or v_kategori = 'on_kayit_basvurusu') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_ay := nullif(p->>'retention_months', '')::int;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_ay is not null and (v_ay < 1 or v_ay > 120) then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI YOK — save_retention_policy'nin daimi KVKK istisnası.

  select rp.retention_months into v_eski_ay
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = v_kategori;

  insert into retention_policies (organization_id, data_category, retention_months, updated_by, updated_at)
  values (v_org, v_kategori, v_ay, auth.uid(), now())
  on conflict (organization_id, data_category)
  do update set retention_months = excluded.retention_months,
                updated_by = excluded.updated_by,
                updated_at = now();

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
-- 5. purge_prereg_submissions() — DEFINER, günlük tarama.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.purge_prereg_submissions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_silinen_orgs uuid[];
  v_count int;
begin
  -- Hedef: eşiği GEÇMİŞ (created_at < now() - N ay) VE status <> 'kabul'
  -- (kabul edilmiş başvuru applications'a bağlıdır, kayıt izi gibi
  -- KORUNUR — dosya başı yorumu). `deleted_at is null` süzgeci
  -- `prereg_submissions_saklama_idx` kısmi indeksiyle eşleşir.
  -- `returning organization_id` GERÇEK silinen kümeyi yakalar (purge_
  -- audit_log/purge_departed_children İLE AYNI "silindi yalanı imkansız"
  -- disiplini).
  with silinen as (
    delete from prereg_submissions ps
     using retention_policies rp
     where rp.organization_id = ps.organization_id
       and rp.data_category = 'on_kayit_basvurusu'
       and rp.retention_months is not null
       and ps.deleted_at is null
       and ps.status <> 'kabul'
       and ps.created_at < now() - (rp.retention_months * interval '1 month')
     returning ps.organization_id
  )
  select array_agg(organization_id) into v_silinen_orgs from silinen;

  v_count := coalesce(array_length(v_silinen_orgs, 1), 0);

  -- Audit — org başına TEK satır, DELETE'ten SONRA. `action` katalogdan
  -- (`data.deleted` — purge_audit_log/purge_departed_children İLE AYNI
  -- genel eylem, `entity_type` ayırt eder — YENİ bir aksiyon İCAT EDİLMEZ).
  -- diff YALNIZ kategori + sayı — çocuk/veli adı/TCKN/sağlık verisi
  -- HİÇBİR ZAMAN yazılmaz.
  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    select s.org_id, null, 'data.deleted', 'prereg_submission', null,
           jsonb_build_object('kategori', 'on_kayit_basvurusu', 'silinen', s.n)
      from (select org_id, count(*) as n from unnest(v_silinen_orgs) as org_id group by org_id) s;
  end if;

  return v_count;
end;
$$;

-- ⚠ AYRI satırlar. `authenticated`'a ASLA verilmez — yalnız service_role/pg_cron.
revoke execute on function public.purge_prereg_submissions() from public;
revoke execute on function public.purge_prereg_submissions() from anon;
revoke execute on function public.purge_prereg_submissions() from authenticated;
grant  execute on function public.purge_prereg_submissions() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. pg_cron — boş slot `45 2`. Dolu slotlar `30 0`/`0 1`/`15 1`/`45 1`/
--    `0 2`/`15 2`/`30 3` — `45 2` ÇAKIŞMAZ (teyit edildi).
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'purge-prereg-submissions') then
    perform cron.unschedule('purge-prereg-submissions');
  end if;
end;
$$;

select cron.schedule('purge-prereg-submissions', '45 2 * * *',
                     $$select public.purge_prereg_submissions()$$);
