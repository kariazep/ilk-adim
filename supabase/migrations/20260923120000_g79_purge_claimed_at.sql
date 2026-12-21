-- G79-A (K2) — purge_queue'ya iki aşamalı kilit: `claimed_at`. Kaynak: rapor
-- 57 §6 #2 ("claim_purge_queue çift claim") + plan docs/superpowers/plans/
-- 2026-09-22-g79-sql-borc.md §0 K2, "Dalga A → Sonnet-A" A1.
--
-- SORUN: `claim_purge_queue` (20260909160000_g57_purge_queue_rpc.sql:63-80)
-- yalnız `processed_at is null` şartıyla `for update skip locked` ile satır
-- kilitler; ama RPC DÖNÜNCE kilit SERBEST kalır (aynı transaction'da değil —
-- her `claim_purge_queue` çağrısı kendi transaction'ıdır, EF'in Edge
-- Function ortamında). `processed_at` yalnız `finalize_purge_batch`
-- çağrılınca dolar. Bu ikisi arasındaki zaman aralığında (EF storage'dan
-- fiilen SİLERKEN) eşzamanlı ikinci bir EF çağrısı (ör. çöken ilk çağrının
-- yeniden tetiklenmesi ya da paralel iki yönetici tıklaması) AYNI satırları
-- tekrar claim edebilir — iki EF aynı objeyi silmeye çalışır (zararsız,
-- olmayan nesne silme idempotent döner — ama satır iki kez "işleniyor"
-- sayılır ve EF'in claim ettiği satır kümesi çakışabilir).
--
-- ÇÖZÜM: `purge_queue.claimed_at timestamptz` — claim anında `now()` ile
-- damgalanır. `claim_purge_queue` artık YALNIZ `processed_at is null AND
-- (claimed_at is null OR claimed_at < now() - interval '10 minutes')`
-- şartındaki satırları seçer + claim ederken `claimed_at`'i günceller
-- (`for update skip locked` AYNEN korunur — eşzamanlı iki çağrı yine aynı
-- satırı kilitlemez). 10 dakikalık eşik: bir EF çağrısı çökerse (satırları
-- claim etti ama `finalize_purge_batch`'e hiç ulaşmadı) satırlar 10 dakika
-- sonra yeniden claim edilebilir hale gelir — kalıcı olarak "askıda" kalmaz.
-- Dönüş şekli (`id, bucket, object_path`) DEĞİŞMEDİ —
-- `supabase/functions/purge-storage/index.ts:98-110` bu şekli okur, EF
-- DEĞİŞMEZ. `finalize_purge_batch` DEĞİŞMEDİ (yalnız `processed_at` damgalar).
--
-- Tabloya YENİ policy/grant EKLENMEDİ (G57 duruşu — `authenticated`'e hâlâ
-- hiçbir erişim yok; yalnız `service_role` DEFINER RPC'ler üzerinden
-- dokunur). pgTAP: 107_g57_purge_kuyruk.sql'e +3 assert (21/22/23).
--
-- GERİ ALMA (ters sırada — `create or replace` ACL'i KORUR, ayrıca revoke
-- gerekmez; sondaki revoke/grant ikilisi idempotent olarak AYNEN kalır):
--   create or replace function public.claim_purge_queue(p_org uuid, p_limit int)
--   returns table (id bigint, bucket text, object_path text)
--   language plpgsql
--   security definer
--   set search_path = public
--   as $$
--   begin
--     if p_org is null then
--       raise exception 'gecersiz_girdi';
--     end if;
--
--     return query
--       select pq.id, pq.bucket, pq.object_path
--         from purge_queue pq
--        where pq.organization_id = p_org and pq.processed_at is null
--        order by pq.id
--        limit greatest(1, least(coalesce(p_limit, 200), 500))
--          for update skip locked;
--   end;
--   $$;
--   revoke all on function public.claim_purge_queue(uuid, int) from public, anon, authenticated;
--   grant execute on function public.claim_purge_queue(uuid, int) to service_role;
--   alter table public.purge_queue drop column claimed_at;

-- ════════════════════════════════════════════════════════════════════
-- 1. `claimed_at` kolonu — bayat claim 10 dk sonra yeniden işlenebilir.
-- ════════════════════════════════════════════════════════════════════

alter table public.purge_queue add column claimed_at timestamptz;

comment on column public.purge_queue.claimed_at is
  'G79 K2 — claim_purge_queue tarafından now() ile damgalanır; 10 dakikadan '
  'eski (bayat) bir claim yeniden claim edilebilir sayılır (çöken EF çağrısı '
  'satırları kalıcı askıda bırakmaz). processed_at doluysa (finalize_purge_'
  'batch tarafından) satır zaten kesin işlenmiş sayılır, claimed_at artık '
  'ilgisizdir.';

-- ════════════════════════════════════════════════════════════════════
-- 2. `claim_purge_queue` — iki aşamalı kilit gövdesi (create or replace,
--    dönüş imzası AYNEN 20260909160000_g57_purge_queue_rpc.sql:63-70).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.claim_purge_queue(p_org uuid, p_limit int)
returns table (id bigint, bucket text, object_path text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  return query
    with secilen as (
      select pq.id
        from public.purge_queue pq
       where pq.organization_id = p_org
         and pq.processed_at is null
         and (pq.claimed_at is null or pq.claimed_at < now() - interval '10 minutes')
       order by pq.id
       limit greatest(1, least(coalesce(p_limit, 200), 500))
         for update skip locked
    )
    update public.purge_queue pq
       set claimed_at = now()
      from secilen
     where pq.id = secilen.id
    returning pq.id, pq.bucket, pq.object_path;
end;
$$;

revoke all on function public.claim_purge_queue(uuid, int) from public, anon, authenticated;
grant execute on function public.claim_purge_queue(uuid, int) to service_role;
